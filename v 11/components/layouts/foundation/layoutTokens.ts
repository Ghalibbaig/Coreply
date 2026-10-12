export const SHELL_DIMENSIONS = {
  headerHeight: 'h-14',
  mobileHeaderHeight: 'h-12',
  sidebarExpanded: 'md:w-[280px]',
  sidebarCollapsed: 'md:w-[72px]',
  mobileBottomNavHeight: 'h-16',
  contentMaxWidth: 'max-w-[1600px]',
} as const;

export const SHELL_SPACING = {
  desktop: 'md:px-6 md:py-6',
  mobile: 'px-4 py-4',
} as const;

export const SPLIT_PANEL_WIDTHS = {
  left: 'xl:w-[320px]',
  right: 'xl:w-[360px]',
} as const;

export const Z_INDEX_SCALE = {
  sticky: 'z-10',
  pageHeader: 'z-20',
  appHeader: 'z-30',
  nav: 'z-40',
  popover: 'z-50',
  drawer: 'z-60',
  modalBackdrop: 'z-70',
  modal: 'z-80',
  toast: 'z-90',
} as const;
