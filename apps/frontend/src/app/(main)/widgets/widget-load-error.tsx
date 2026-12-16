export function WidgetLoadError({ message }: { message: string }) {
  return (
    <div className="flex flex-col gap-4 p-10">
      <h1 className="text-[40px] font-bold leading-[1.2]">Widget</h1>
      <p role="alert">{message}</p>
    </div>
  );
}
