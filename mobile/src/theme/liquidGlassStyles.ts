/**
 * Liquid Glass Effect Style Guide
 * Based on the design specifications for creating glassmorphism effects
 */

export const liquidGlassStyles = {
  // Main wrapper container for liquid glass effect
  glassWrapper: {
    // Layout
    width: 390, // Fixed width (can be adjusted)
    height: 71, // Hug content height
    borderRadius: 26, // Rounded corners
    padding: 10, // Inner padding

    // Glass effect with blur
    backgroundColor: 'rgba(59, 35, 166, 0.1)', // Indigo Blue with 10% opacity
    backdropFilter: 'blur(8px)', // Background blur of 8px
    WebkitBackdropFilter: 'blur(8px)', // Safari support

    // Border for glass edge
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)', // White border with transparency

    // Layout properties
    flexDirection: 'row' as const,
    gap: 8, // 8px gap between items
    alignItems: 'center' as const,
    justifyContent: 'center' as const,

    // Shadow for depth (optional)
    shadowColor: '#3B23A6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10, // Android shadow
  },

  // For React Native BlurView configuration
  blurViewConfig: {
    blurType: 'extraLight' as const,
    blurAmount: 8,
    reducedTransparencyFallbackColor: 'white',
  },

  // Alternative glass effects for different intensities
  glassEffects: {
    light: {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    medium: {
      backgroundColor: 'rgba(59, 35, 166, 0.1)', // Default
      borderColor: 'rgba(255, 255, 255, 0.18)',
    },
    strong: {
      backgroundColor: 'rgba(59, 35, 166, 0.15)',
      borderColor: 'rgba(255, 255, 255, 0.25)',
    },
  },

  // CSS for web (if needed)
  webGlassCSS: `
    .liquid-glass {
      /* Layout */
      width: 390px;
      height: 71px;
      border-radius: 26px;
      padding: 10px;
      gap: 8px;

      /* Glass effect */
      background: rgba(59, 35, 166, 0.1);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);

      /* Border */
      border: 1px solid rgba(255, 255, 255, 0.18);

      /* Shadow */
      box-shadow: 0 4px 20px rgba(59, 35, 166, 0.1);

      /* Layout */
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
    }
  `,
};

// Helper function to create liquid glass style with custom colors
export const createLiquidGlass = (
  color: string = '#3B23A6',
  opacity: number = 0.1,
  blurAmount: number = 8
) => {
  // Convert hex to RGB
  const hexToRgb = (hex: string) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : { r: 59, g: 35, b: 166 }; // Default to indigo blue
  };

  const rgb = hexToRgb(color);

  return {
    backgroundColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${opacity})`,
    backdropFilter: `blur(${blurAmount}px)`,
    WebkitBackdropFilter: `blur(${blurAmount}px)`,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 26,
  };
};

export default liquidGlassStyles;