import { useScroll, useTransform, motion } from "framer-motion";
import { useRef } from "react";

import "./BrandAnimation.css";

function BrandAnimation() {
  const containerRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const scale = useTransform(scrollYProgress, [0, 0.7], [1, 0.35]);

  const opacity = useTransform(
    scrollYProgress,
    [0, 0.7, 1],
    [1, 1, 0]
  );

  const y = useTransform(scrollYProgress, [0, 0.7], [0, -150]);

  return (
    <section className="brand-animation" ref={containerRef}>
      <div className="brand-animation-sticky">

        <motion.div
          className="brand-animation-logo"
          style={{ scale, opacity, y }}
          dir="ltr"
        >
          <h1>NOVELLE</h1>
          <span>THE ART OF LIVING</span>
        </motion.div>

        <motion.div
          className="brand-animation-glow"
          style={{ opacity }}
        />

      </div>
    </section>
  );
}

export default BrandAnimation;