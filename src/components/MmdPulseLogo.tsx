interface MmdPulseLogoProps {
  accentColor: string;
}

export function MmdPulseLogo({ accentColor }: MmdPulseLogoProps) {
  return (
    <div
      className="relative flex h-10 w-10 items-center justify-center rounded-full transition-all duration-500"
      style={{
        backgroundColor: accentColor,
        boxShadow: `0 0 24px ${accentColor}55`,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 40 40"
        className="h-6 w-6"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Minimal NEXA MUSIC circular acoustic wave mark */}
        <path
          d="M7 21.5C10.2 21.5 11.4 13.5 14.3 13.5C17.2 13.5 17.6 27 20.5 27C23.4 27 24.4 11.5 27.3 11.5C30.1 11.5 30.8 21.5 33.5 21.5"
          stroke="#061214"
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
