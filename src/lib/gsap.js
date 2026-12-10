// Register GSAP plugins exactly once. GSAP 3.13+ ships ScrollTrigger, SplitText and Flip for free.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);
ScrollTrigger.config({ ignoreMobileResize: true }); // the iOS toolbar collapsing is not a layout change
export { gsap, ScrollTrigger, SplitText, Flip };
