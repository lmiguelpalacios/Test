import { useId, type SVGProps } from 'react'

/** Shared F-ribbon path data (viewBox 0 0 100 100), traced from the approved Variante 2 mark. */
const FIBUFLOW_LOGO_UPPER_PATH =
  'M 38.34 23.18 L 74.20 23.18 L 74.34 24.34 L 73.91 26.82 L 73.03 28.72 L 71.72 30.61 L 70.26 32.07 L 68.51 33.24 L 66.03 34.26 L 63.99 34.69 L 37.17 34.69 L 34.26 35.28 L 31.78 36.30 L 30.03 37.46 L 27.84 39.80 L 26.68 41.98 L 26.68 42.42 L 26.68 34.26 L 27.11 32.22 L 28.43 29.30 L 30.61 26.68 L 32.94 24.93 L 36.15 23.62 L 38.19 23.32 Z'

const FIBUFLOW_LOGO_LOWER_PATH =
  'M 39.21 43.15 L 66.18 43.29 L 66.03 45.77 L 65.45 47.52 L 63.56 50.73 L 60.79 53.06 L 59.18 53.94 L 57.29 54.52 L 55.25 54.81 L 40.38 54.81 L 39.07 55.39 L 38.19 57.00 L 38.05 66.62 L 36.88 69.97 L 35.13 72.45 L 32.51 74.64 L 29.30 76.09 L 26.68 76.38 L 26.68 54.66 L 27.55 51.17 L 29.01 48.54 L 32.22 45.48 L 35.86 43.73 L 37.76 43.29 L 39.07 43.29 Z'

export interface FibuFlowLogoProps extends Omit<SVGProps<SVGSVGElement>, 'width' | 'height' | 'viewBox'> {
  /** Pixel size for both width and height. Defaults to 32. */
  size?: number
}

/**
 * Crisp vector FibuFlow mark (Variante 2). Uses `useId()` so multiple instances
 * on one page never collide on their `<linearGradient>` IDs.
 * Pass `aria-hidden` when paired with visible “FiBuFlow” text.
 */
export function FibuFlowLogo({ size = 32, className, ...rest }: FibuFlowLogoProps) {
  const reactId = useId().replace(/:/g, '')
  const gradientId = `fibuflow-logo-gradient-${reactId}`

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      className={className}
      {...rest}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="10"
          y1="10"
          x2="90"
          y2="90"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2C3294" />
          <stop offset="45%" stopColor="#1D68C4" />
          <stop offset="100%" stopColor="#00B8D9" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="22" fill={`url(#${gradientId})`} />
      <path fill="#FFFFFF" d={FIBUFLOW_LOGO_UPPER_PATH} />
      <path fill="#FFFFFF" d={FIBUFLOW_LOGO_LOWER_PATH} />
    </svg>
  )
}
