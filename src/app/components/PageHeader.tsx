export default function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="pt-6 lg:pt-8">
      <div className="mx-auto flex w-full max-w-5xl items-end justify-between gap-3 px-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight lg:text-3xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-sm text-neutral-500">{subtitle}</p>
          )}
        </div>
        {children}
      </div>
    </header>
  );
}
