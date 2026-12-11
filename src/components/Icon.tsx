// One stroke icon set, 1.25px lines on a 24 grid, drawn for this site.
const paths: Record<string, React.ReactNode> = {
  arrow: <path d="M4 12h15m-5-5 5 5-5 5" />,
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="1.5" />
      <path d="M3.5 9.5h17M8 3v4m8-4v4" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  ticket: (
    <path d="M3.5 6.5h17v3.5a2 2 0 0 0 0 4v3.5h-17V14a2 2 0 0 0 0-4V6.5ZM15 6.5v11" />
  ),
  gift: (
    <>
      <path d="M4 9.5h16v3H4zM5.5 12.5v8h13v-8M12 9.5v11" />
      <path d="M12 9.5S10.5 4 8 4.5 7 9.5 12 9.5Zm0 0s1.5-5.5 4-5 1 5-4 5Z" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5.5l10-2V16" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="16" r="2.5" />
    </>
  ),
  plate: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
    </>
  ),
  cup: (
    <>
      <path d="M4.5 8.5h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5v-5Z" />
      <path d="M16.5 10h1.5a2.5 2.5 0 0 1 0 5h-1.8M8 3.5c0 1.5 1.5 1.5 1.5 3M12 3.5c0 1.5 1.5 1.5 1.5 3" />
    </>
  ),
  glass: <path d="M7 3.5h10l-1 6.5a4 4 0 0 1-8 0L7 3.5Zm5 10.5v6.5m-3.5 0h7M7.6 7.5h8.8" />,
  sparkle: <path d="M12 3.5c.6 4.4 2.1 5.9 6.5 6.5-4.4.6-5.9 2.1-6.5 6.5-.6-4.4-2.1-5.9-6.5-6.5 4.4-.6 5.9-2.1 6.5-6.5ZM18.5 15.5c.3 1.8.9 2.4 2.5 2.7-1.6.3-2.2.9-2.5 2.6-.3-1.7-.9-2.3-2.5-2.6 1.6-.3 2.2-.9 2.5-2.7Z" />,
  train: (
    <>
      <rect x="5.5" y="3.5" width="13" height="13" rx="3" />
      <path d="M5.5 10.5h13M9 20.5l1.5-4m4.5 4-1.5-4" />
      <circle cx="9" cy="13.5" r=".6" />
      <circle cx="15" cy="13.5" r=".6" />
    </>
  ),
  car: (
    <>
      <path d="M4 15.5v-3l2-5h12l2 5v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" />
      <path d="M4 12.5h16M7 16.5V19m10-2.5V19" />
    </>
  ),
  access: (
    <>
      <circle cx="12" cy="4.8" r="1.6" />
      <path d="M6 8.5l6 1.2 6-1.2M12 9.7v4.3l-3 6.5m3-6.5 3 6.5" />
    </>
  ),
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />
      <path d="m4 6.5 8 6 8-6" />
    </>
  ),
  phone: <path d="M6.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  menu: <path d="M4 8h16M4 16h16" />,
  pause: <path d="M9 6v12m6-12v12" />,
  play: <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />,
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.5 19.5a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 7m2 7.5a6.5 6.5 0 0 0-2.5-5.1" />
    </>
  ),
  chart: <path d="M4 20V4m0 16h16M8 16v-4m4 4V8m4 8v-6" />,
  list: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  store: (
    <>
      <path d="M4 9.5 5.5 4h13L20 9.5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0" />
      <path d="M5.5 11.5v8.5h13v-8.5M10 20v-5h4v5" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8v2.7m0 13v2.7M21.2 12h-2.7m-13 0H2.8m15.7-6.5-1.9 1.9M7.4 16.6l-1.9 1.9m13 0-1.9-1.9M7.4 7.4 5.5 5.5" />
    </>
  ),
  inbox: <path d="M3.5 13.5 6 5.5h12l2.5 8v5h-17v-5Zm0 0h5l1 2.5h5l1-2.5h5" />,
  logout: <path d="M14 4.5h4.5v15H14M10 8l-4 4 4 4m-4-4h11" />,
  trash: <path d="M5 7h14M10 7V4.5h4V7m-7 0 .8 12.5h8.4L17 7" />,
  edit: <path d="M4.5 19.5h4l10-10-4-4-10 10v4ZM13 7l4 4" />,
  external: <path d="M13.5 4.5h6v6m0-6-9 9m-1-7h-5v13h13v-5" />,
  image: <path d="M4.5 5.5h15v13h-15zM4.5 15.5l4.5-4.5 4 4 2.5-2.5 4 4M15 9.5h.01" />,
};

export function Icon({ name, size = 20, className = "" }: { name: keyof typeof paths | string; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {paths[name]}
    </svg>
  );
}
