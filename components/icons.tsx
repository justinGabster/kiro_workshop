import type { SVGProps } from "react";

// Chunky line icons drawn on a 24px grid with a 2.5px stroke, to sit next to 3px borders.
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 22, children, ...props }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export const PlusIcon = (p: IconProps) => <Icon {...p}><path d="M12 4v16M4 12h16" /></Icon>;
export const PhotoIcon = (p: IconProps) => (
  <Icon {...p}><rect x="3" y="5" width="18" height="14" /><circle cx="9" cy="10" r="1.6" /><path d="m4 18 5.5-5.5L13 16l3-3 4 4" /></Icon>
);
export const MicIcon = (p: IconProps) => (
  <Icon {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></Icon>
);
export const MusicIcon = (p: IconProps) => (
  <Icon {...p}><path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></Icon>
);
export const PlayIcon = (p: IconProps) => <Icon {...p} fill="currentColor"><path d="M7 4.5v15l12-7.5z" /></Icon>;
export const PauseIcon = (p: IconProps) => <Icon {...p} fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></Icon>;
export const StopIcon = (p: IconProps) => <Icon {...p} fill="currentColor"><path d="M5 5h14v14H5z" /></Icon>;
export const TrashIcon = (p: IconProps) => (
  <Icon {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></Icon>
);
export const ArrowLeftIcon = (p: IconProps) => <Icon {...p}><path d="M20 12H5M11 5l-7 7 7 7" /></Icon>;
export const ArrowRightIcon = (p: IconProps) => <Icon {...p}><path d="M4 12h15M13 5l7 7-7 7" /></Icon>;
export const CloseIcon = (p: IconProps) => <Icon {...p}><path d="M5 5l14 14M19 5 5 19" /></Icon>;
export const SearchIcon = (p: IconProps) => <Icon {...p}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></Icon>;
export const PencilIcon = (p: IconProps) => <Icon {...p}><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></Icon>;
export const CheckIcon = (p: IconProps) => <Icon {...p}><path d="m4 12.5 5 5L20 6.5" /></Icon>;
export const UploadIcon = (p: IconProps) => <Icon {...p}><path d="M12 16V4M6.5 9.5 12 4l5.5 5.5M4 20h16" /></Icon>;
export const LockIcon = (p: IconProps) => (
  <Icon {...p}><rect x="4" y="10" width="16" height="11" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></Icon>
);
