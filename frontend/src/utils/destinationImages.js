/**
 * WanderAI — destinationImages
 *
 * A shared, deterministic lookup of real destination photos used to replace
 * CSS-gradient placeholder visuals with actual landmark photography. Each
 * value is a stable Unsplash CDN photo URL (the direct `images.unsplash.com`
 * asset URL, not the deprecated `source.unsplash.com` redirect API) sized and
 * compressed for use as a small card thumbnail/background.
 *
 * Consumers should always treat a missing key or a failed image load as a
 * signal to fall back to the existing gradient/emoji treatment — see the
 * `onError` handling in `Landing.jsx` and `CreatePlan.jsx`.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

/**
 * Real landmark photo URLs keyed by destination city name. Keys intentionally
 * match the destination names used across `Landing.jsx` (postcard row) and
 * `CreatePlan.jsx` (popular-destination pills) exactly.
 */
export const DESTINATION_IMAGES = {
  Paris: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=400&q=60',
  Tokyo: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=400&q=60',
  Bali: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=400&q=60',
  Manali: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=400&q=60',
  Goa: 'https://images.unsplash.com/photo-1587922546307-776227941871?auto=format&fit=crop&w=400&q=60',
  Jaipur: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=400&q=60',
  Rome: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=400&q=60',
  Kyoto: 'https://images.unsplash.com/photo-1478436127897-769e1b3f0f36?auto=format&fit=crop&w=400&q=60',
};

export default DESTINATION_IMAGES;
