export function PwaniBiteLogo({
  light = false,
  size = "md",
}: {
  light?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const textSize =
    size === "lg" ? "text-3xl" : size === "sm" ? "text-xl" : "text-2xl";
  const pinSize = size === "lg" ? "h-7 w-7" : size === "sm" ? "h-5 w-5" : "h-6 w-6";

  return (
    <span className="inline-flex items-center gap-1 select-none">
      <span
        className={`${textSize} font-extrabold tracking-tight ${
          light ? "text-white" : "text-[#00A082]"
        }`}
      >
        PwaniBite
      </span>
      <svg
        viewBox="0 0 28 32"
        className={`${pinSize} -mt-1.5 shrink-0`}
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M14 2C7.925 2 3 6.925 3 13c0 7.5 11 17 11 17s11-9.5 11-17C25 6.925 20.075 2 14 2Z"
          fill={light ? "#FFC244" : "#00A082"}
        />
        <circle cx="14" cy="12.5" r="4.5" fill={light ? "#1D1D1D" : "#FFC244"} />
      </svg>
    </span>
  );
}

export function RestaurantsIllustration() {
  return (
    <svg viewBox="0 0 180 150" className="mx-auto h-36 w-44" fill="none" aria-hidden="true">
      {/* Warm Glovo Yellow Organic Blob */}
      <path
        d="M145 78c6 30-16 58-50 61-34 3-64-17-68-47-4-30 14-66 49-72 35-6 63 28 69 58Z"
        fill="#FFC244"
      />
      {/* Storefront Awning */}
      <path
        d="M46 46h64l8 20H38l8-20Z"
        fill="#FFFFFF"
        stroke="#1D1D1D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M46 66v44h64V66"
        fill="#FFFFFF"
        stroke="#1D1D1D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M58 46l-3 20M78 46v20M98 46l3 20" stroke="#1D1D1D" strokeWidth="2.2" />
      <rect x="65" y="78" width="26" height="32" rx="3" fill="#FFF3D6" stroke="#1D1D1D" strokeWidth="2.3" />
      {/* Steaming Coastal Bowl */}
      <path
        d="M44 98h50c0 17-11 28-25 28s-25-11-25-28Z"
        fill="#FFFFFF"
        stroke="#1D1D1D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M36 90l32 8M40 81l28 13" stroke="#1D1D1D" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="62" cy="94" r="5" fill="#FFC244" stroke="#1D1D1D" strokeWidth="2" />
      <circle cx="76" cy="94" r="5" fill="#00A082" stroke="#1D1D1D" strokeWidth="2" />
      {/* Takeaway Bag */}
      <rect
        x="104"
        y="74"
        width="34"
        height="46"
        rx="4"
        fill="#FFFFFF"
        stroke="#1D1D1D"
        strokeWidth="2.5"
      />
      <path
        d="M113 74v-5a8 8 0 0 1 16 0v5"
        stroke="#1D1D1D"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="121" cy="97" r="6" fill="#FFC244" stroke="#1D1D1D" strokeWidth="2" />
    </svg>
  );
}

export function FastDeliveryIllustration() {
  return (
    <svg viewBox="0 0 180 150" className="mx-auto h-36 w-44" fill="none" aria-hidden="true">
      {/* Organic Yellow Blob */}
      <path
        d="M152 80c3 31-24 56-59 58-35 2-64-20-65-51-1-31 21-60 56-64 35-4 65 26 68 57Z"
        fill="#FFC244"
      />
      {/* Dashed Route & Map Pins */}
      <path
        d="M52 44c18-16 44-10 58 8"
        stroke="#1D1D1D"
        strokeWidth="2"
        strokeDasharray="4 4"
        strokeLinecap="round"
      />
      <path
        d="M46 22c-6 0-11 4.8-11 10.8 0 7.5 11 16.2 11 16.2s11-8.7 11-16.2C57 26.8 52 22 46 22Z"
        fill="#FFFFFF"
        stroke="#1D1D1D"
        strokeWidth="2.4"
      />
      <circle cx="46" cy="32.5" r="3.5" fill="#00A082" />
      {/* Delivery Box */}
      <rect
        x="104"
        y="48"
        width="38"
        height="34"
        rx="4"
        fill="#FFFFFF"
        stroke="#1D1D1D"
        strokeWidth="2.5"
      />
      <path d="M104 60h38M123 48v34" stroke="#1D1D1D" strokeWidth="2.2" />
      {/* Scooter Silhouette */}
      <circle cx="56" cy="112" r="11" fill="#FFFFFF" stroke="#1D1D1D" strokeWidth="2.5" />
      <circle cx="56" cy="112" r="4" fill="#FFC244" stroke="#1D1D1D" strokeWidth="2" />
      <circle cx="114" cy="112" r="11" fill="#FFFFFF" stroke="#1D1D1D" strokeWidth="2.5" />
      <circle cx="114" cy="112" r="4" fill="#FFC244" stroke="#1D1D1D" strokeWidth="2" />
      <path
        d="M48 99h24l12-20h18l8 24H66"
        fill="#FFFFFF"
        stroke="#1D1D1D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M98 79l-6-16h12" stroke="#1D1D1D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Speed Lines */}
      <path d="M22 92h18M18 102h14" stroke="#1D1D1D" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function FreshCheckoutIllustration() {
  return (
    <svg viewBox="0 0 180 150" className="mx-auto h-36 w-44" fill="none" aria-hidden="true">
      {/* Organic Yellow Blob */}
      <path
        d="M148 76c5 32-19 60-54 62-35 2-64-20-66-51-2-31 19-63 54-67 35-4 61 24 66 56Z"
        fill="#FFC244"
      />
      {/* Grocery / Meal Paper Bag */}
      <path
        d="M52 56h48l-4 64H56l-4-64Z"
        fill="#FFFFFF"
        stroke="#1D1D1D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M62 56l4-24 14 4-4 20M80 56l8-20 12 6-8 14"
        fill="#FFF3D6"
        stroke="#1D1D1D"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      {/* Mobile Phone With Checkmark (M-Pesa / Card) */}
      <rect
        x="96"
        y="44"
        width="44"
        height="76"
        rx="8"
        fill="#FFFFFF"
        stroke="#1D1D1D"
        strokeWidth="2.5"
      />
      <rect x="103" y="54" width="30" height="48" rx="4" fill="#E6F5F2" stroke="#1D1D1D" strokeWidth="2" />
      <circle cx="118" cy="78" r="10" fill="#00A082" />
      <path
        d="M113.5 78l3 3 6.5-6.5"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="118" cy="111" r="2.2" fill="#1D1D1D" />
    </svg>
  );
}

export function HeroWaveBottom({ fill = "#FFFFFF" }: { fill?: string }) {
  return (
    <div className="pointer-events-none w-full overflow-hidden leading-none">
      <svg
        viewBox="0 0 1440 72"
        className="block h-10 w-full sm:h-14"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,24 C360,84 1080,-16 1440,36 L1440,72 L0,72 Z"
          fill={fill}
        />
      </svg>
    </div>
  );
}
