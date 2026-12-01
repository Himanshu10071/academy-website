export function UploadProgress({ progress, label = "Upload progress" }: { progress: number | undefined; label?: string }) {
  if (progress === undefined) return null;
  return <label className="upload-progress">
    {label} ({progress}%)
    <progress value={progress} max={100} />
  </label>;
}
