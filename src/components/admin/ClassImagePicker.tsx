import { useId, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { uploadClassImage } from '@/lib/classImages'
import { ClassImage } from '@/components/classes/ClassImage'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'

/**
 * Photo picker for the admin class form. Uploads the chosen file to storage
 * and reports the public URL (or null when removed) via onChange.
 */
export function ClassImagePicker({
  name,
  value,
  onChange,
  onUploadingChange,
}: {
  name: string
  value: string | null
  onChange: (url: string | null) => void
  onUploadingChange?: (uploading: boolean) => void
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function setBusy(busy: boolean) {
    setUploading(busy)
    onUploadingChange?.(busy)
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Reset so choosing the same file again still fires onChange.
    event.target.value = ''
    if (!file) return

    try {
      setBusy(true)
      setError(null)
      const url = await uploadClassImage(file)
      onChange(url)
    } catch (err) {
      console.error('Failed to upload class image:', err)
      setError(
        err instanceof Error ? err.message : 'Failed to upload the image.',
      )
    } finally {
      setBusy(false)
    }
  }

  const openPicker = () => inputRef.current?.click()

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
        Class photo
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={handleFile}
        disabled={uploading}
      />

      {value ? (
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center">
          <div className="relative shrink-0">
            <ClassImage
              name={name || 'Class'}
              imageUrl={value}
              className="h-24 w-full rounded-lg sm:w-36"
            />
            {uploading && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-white/70">
                <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
              </div>
            )}
          </div>
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={openPicker}
              disabled={uploading}
            >
              <RefreshCw className="h-4 w-4" /> Replace
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setError(null)
                onChange(null)
              }}
              disabled={uploading}
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" /> Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={openPicker}
          disabled={uploading}
          className="flex w-full items-center gap-4 rounded-xl border-2 border-dashed border-slate-300 p-3 text-left transition-colors hover:border-brand-400 hover:bg-brand-50/60 disabled:cursor-wait disabled:opacity-70"
        >
          <ClassImage
            name={name || 'Class'}
            className="h-16 w-24 shrink-0 rounded-lg"
          />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-sm font-semibold text-brand-700">
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Uploading…
                </>
              ) : (
                <>
                  <ImagePlus className="h-4 w-4" /> Upload a photo
                </>
              )}
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">
              JPG, PNG or WebP, up to 5 MB. Without a photo a themed cover is
              shown.
            </span>
          </span>
        </button>
      )}

      {error && <Alert variant="error">{error}</Alert>}
    </div>
  )
}
