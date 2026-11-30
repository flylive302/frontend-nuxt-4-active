import { ref } from 'vue'
import type {
  ImageUploadFolder,
  ImageUploadAuthParams,
  ImageUploadResult,
  ImageUploadProgress,
} from '~/types/asset/upload'
import {
  IMAGEKIT_UPLOAD_URL,
  MAX_IMAGE_SIZE,
  ALLOWED_IMAGE_TYPES,
} from '~/types/asset/upload'
import { GIF_MIME_TYPE, MAX_GIF_UPLOAD_BYTES, UPLOAD_IMAGE_CAPS } from '~/constants/upload'
import { downscaleImageForUpload } from '~/utils/image-file'
import { normalizeFetchError } from '~/utils/api/normalizeFetchError'


interface UploadOptions {
  /** Progress callback (0-100) */
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}

export function useImageUpload() {
  const { api } = useApi()

  /**
   * GIF is accepted only for folders whose cap
   * sets `keepAnimatedGif`, with its own size ceiling (`MAX_GIF_UPLOAD_BYTES`)
   * — `ALLOWED_IMAGE_TYPES` itself stays JPG/PNG/WebP because the agency forms
   * mirror it for their own copy.
   * @throws Error if file is invalid
   */
  function validateFile(file: File, folder: ImageUploadFolder): void {
    if (!file) {
      throw new Error('No file provided')
    }

    const isAllowedGif = file.type === GIF_MIME_TYPE && UPLOAD_IMAGE_CAPS[folder].keepAnimatedGif
    const maxBytes = isAllowedGif ? MAX_GIF_UPLOAD_BYTES : MAX_IMAGE_SIZE
    if (file.size > maxBytes) {
      throw new Error(`File size exceeds ${maxBytes / 1024 / 1024}MB limit`)
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type) && !isAllowedGif) {
      throw new Error('Invalid file type. Allowed: JPG, PNG, WebP')
    }
  }

  /**
   * Keyed by `folder` rather than an options argument on purpose: every caller
   * already passes a folder, including the ones going through
   * `createUploadState()`, so no call site has to opt in. Falls back to the
   * original file on any failure — see `downscaleImageForUpload`.
   */
  function prepareForUpload(file: File, folder: ImageUploadFolder): Promise<File> {
    return downscaleImageForUpload(file, UPLOAD_IMAGE_CAPS[folder])
  }

  /**
   * Rate limited to 10 requests per minute.
   */
  async function getAuthParams(folder: ImageUploadFolder): Promise<ImageUploadAuthParams> {
    const response = await api<{ data: ImageUploadAuthParams }>('/uploads/auth-params', {
      method: 'POST',
      body: { folder, expire_seconds: 300 }, // 5 minutes, well under 1 hour limit
    })



    return response.data
  }

  async function uploadToImageKit(
    file: File,
    authParams: ImageUploadAuthParams,
    options: UploadOptions = {}
  ): Promise<ImageUploadResult> {
    const { onProgress, signal } = options

    const formData = new FormData()
    formData.append('file', file)
    formData.append('fileName', file.name)
    formData.append('folder', authParams.folder)
    formData.append('publicKey', authParams.publicKey)
    formData.append('signature', authParams.signature)
    formData.append('expire', authParams.expire.toString())
    formData.append('token', authParams.token)

    // Use XMLHttpRequest for progress tracking
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()

      if (signal) {
        signal.addEventListener('abort', () => {
          xhr.abort()
          reject(new Error('Upload cancelled'))
        })
      }

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable && onProgress) {
          const percent = Math.round((e.loaded / e.total) * 100)
          onProgress(percent)
        }
      })

      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const result = JSON.parse(xhr.responseText)
            resolve({
              fileId: result.fileId,
              url: result.url,
              name: result.name,
              size: result.size,
              width: result.width,
              height: result.height,
            })
          } catch {
            reject(new Error('Invalid response from ImageKit'))
          }
        } else {
          let errorMessage = `Upload failed with status ${xhr.status}`
          try {
            const errorResponse = JSON.parse(xhr.responseText)
            if (errorResponse.message) {
              errorMessage = errorResponse.message
            }
          } catch {
            // Use default error message
          }
          reject(new Error(errorMessage))
        }
      })

      xhr.addEventListener('error', () => reject(new Error('Network error during upload')))
      xhr.addEventListener('timeout', () => reject(new Error('Upload timed out')))

      xhr.open('POST', IMAGEKIT_UPLOAD_URL)
      xhr.timeout = 120_000 // 2 minute timeout for large files
      xhr.send(formData)
    })
  }

  async function uploadImage(
    file: File,
    folder: ImageUploadFolder,
    options: UploadOptions = {}
  ): Promise<ImageUploadResult> {
    // Validate — against the ORIGINAL file, so the 5MB ceiling still means
    // "what the user may pick", not "what survived the downscale".
    validateFile(file, folder)

    const prepared = await prepareForUpload(file, folder)

    const authParams = await getAuthParams(folder)

    return uploadToImageKit(prepared, authParams, options)
  }

  function createUploadState() {
    const state = ref<ImageUploadProgress>({
      status: 'idle',
      progress: 0,
    })

    // The File behind the current `success` result. A multi-image form that
    // aborts on a later failure retries every upload; re-sending an unchanged
    // file burns another `/uploads/auth-params` call against its 10/min throttle.
    let uploadedFile: File | null = null

    async function upload(file: File, folder: ImageUploadFolder): Promise<ImageUploadResult | null> {
      if (state.value.status === 'success' && state.value.result && uploadedFile === file) {
        return state.value.result
      }

      uploadedFile = null
      state.value = { status: 'uploading', progress: 0 }

      try {
        const result = await uploadImage(file, folder, {
          onProgress: (percent) => {
            state.value = { status: 'uploading', progress: percent }
          },
        })

        uploadedFile = file
        state.value = { status: 'success', progress: 100, result }
        return result
      } catch (error) {
        state.value = { status: 'error', progress: 0, error: describeUploadError(error) }
        return null
      }
    }

    function reset() {
      uploadedFile = null
      state.value = { status: 'idle', progress: 0 }
    }

    return {
      state,
      upload,
      reset,
    }
  }

  /**
   * User-facing message for a failed upload. `getAuthParams` fails with an
   * ofetch error carrying `response` (e.g. the 429 from the auth-params
   * throttle); validation and the ImageKit XHR fail with plain `Error`s whose
   * message is already user-readable.
   */
  function describeUploadError(error: unknown): string {
    if (error && typeof error === 'object' && 'response' in error) {
      const normalized = normalizeFetchError(error)
      return normalized.status === 429
        ? 'Too many upload attempts. Please wait a minute and try again.'
        : normalized.message
    }
    return error instanceof Error ? error.message : 'Upload failed'
  }

  return {
    validateFile,
    prepareForUpload,
    getAuthParams,
    uploadToImageKit,
    uploadImage,
    createUploadState,
  }
}
