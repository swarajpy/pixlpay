export function Toast({ message }: { message: string }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4"
    >
      {message && (
        <p className="sheet rounded-full bg-ink px-4 py-2 text-sm text-white">{message}</p>
      )}
    </div>
  );
}
