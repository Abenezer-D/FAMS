import React from 'react';
import coopLogoImg from '../assets/images/coop_oromia_logo_v2_1785522745702.jpg';

interface CoopLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'full' | 'icon';
  showSubtitle?: boolean;
}

export const CoopLogo: React.FC<CoopLogoProps> = ({
  className = '',
  size = 'md',
  variant = 'full',
  showSubtitle = true,
}) => {
  // Height sizing
  const heightMap = {
    sm: 'h-7',
    md: 'h-9',
    lg: 'h-12',
    xl: 'h-16',
  };

  const currentHeight = heightMap[size] || heightMap.md;

  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <div className="relative flex items-center">
        {/* Render generated Coop Bank logo image */}
        <img
          src={coopLogoImg}
          alt="Coop Bank of Oromia Logo"
          referrerPolicy="no-referrer"
          className={`${currentHeight} w-auto object-contain rounded-lg bg-white p-1 shadow-sm border border-slate-200/50 dark:border-slate-800`}
        />
      </div>

      {variant === 'full' && showSubtitle && (
        <div className="hidden sm:flex flex-col justify-center">
          <span className="font-extrabold text-slate-900 dark:text-white text-sm leading-tight tracking-tight">
            Coop Bank
          </span>
          <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-semibold tracking-wider uppercase">
            Fixed Asset Management
          </span>
        </div>
      )}
    </div>
  );
};

export default CoopLogo;
