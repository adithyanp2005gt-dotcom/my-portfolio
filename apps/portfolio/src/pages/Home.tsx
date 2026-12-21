import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Hero } from '../sections/Hero';
import { Philosophy } from '../sections/Philosophy';
import { SelectedProjects } from '../sections/SelectedProjects';
import { Achievements } from '../sections/Achievements';
import { Education } from '../sections/Education';
import { Skills } from '../sections/Skills';
import { ResearchAndDevelopment } from '../sections/ResearchAndDevelopment';
import { About } from '../sections/About';
import { Contact } from '../sections/Contact';
import { seo } from '../utils/seo';

export const Home: React.FC = () => {
  useEffect(() => {
    fetch('/api/v1/settings')
      .then((res) => res.json())
      .then((res) => {
        if (res.success && res.data) {
          seo({
            title: res.data.siteTitle || 'ADITHYAN P | AI & ML Engineer',
            description: res.data.description || 'Portfolio of ADITHYAN P, AI & ML Engineer.'
          });
        }
      })
      .catch(() => {});
  }, []);

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      className="relative w-full"
    >
      <Hero />
      <Philosophy />
      <SelectedProjects />
      <Achievements />
      <Education />
      <Skills />
      <ResearchAndDevelopment />
      <About />
      <Contact />
    </motion.div>
  );
};
