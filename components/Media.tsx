export const VIDEO_RE = /\.(mp4|webm|mov|m4v)$/i;

/** Renders an image or a video from a path — the file extension decides. */
export function Media({
  src,
  alt = "",
  className,
}: {
  src: string;
  alt?: string;
  className?: string;
}) {
  if (VIDEO_RE.test(src)) {
    return (
      <video
        src={src}
        controls
        muted
        loop
        playsInline
        preload="metadata"
        className={className}
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} />;
}
