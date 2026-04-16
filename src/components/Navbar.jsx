import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, Zap, Menu, X } from 'lucide-react';

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Animation Variants
  const containerVariants = {
    hidden: { opacity: 0, y: -25 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        staggerChildren: 0.08,
        ease: [0.22, 1, 0.36, 1]
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: -20 },
    visible: { 
      opacity: 1, 
      y: 0, 
      transition: { type: "spring", stiffness: 260, damping: 20 } 
    }
  };

  const navLinks = [
    { name: 'Overview', path: '/' },
    { name: 'Predictions', path: '/predictions' },
    { name: 'Market Mood', path: '/analysis' },
    { name: 'Compare', path: '/chart' },
    { name: 'Calculator', path: '/calculator' },
    { name: 'Trading', path: '/paper-trading' },
    { name: 'News', path: '/news' },
    { name: 'Market', path: '/markets' },
    { name: 'WatchList', path: '/watchlist' },
  ];

  return (
    <motion.nav
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      /* Changed 'fixed' to 'sticky' so content moves down relative to it */
      className={`
        sticky top-0 w-full z-[100] px-6 lg:px-12 py-4
        flex items-center justify-between transition-all duration-700
        ${scrolled 
          ? 'bg-[#050505]/90 backdrop-blur-xl border-b border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.8)]' 
          : 'bg-[#050505] border-b border-transparent'}
      `}
    >
      {/* LOGO SECTION */}
      <motion.div variants={itemVariants} className="flex items-center group">
        <Link to='/' className='flex gap-3 relative'>
          <img src="/logos/gamma.png" className='absolute top-0 left-8 z-0 w-12 h-12 scale-130 rotate-10 opacity-40' />
          <div className='relative z-10 text-3xl text-white font-bold syne'>gamma</div>
        </Link>
      </motion.div>

      {/* DESKTOP NAV LINKS */}
      <div className="hidden lg:flex items-center gap-1">
        {navLinks.map((link) => (
          <motion.div key={link.name} variants={itemVariants}>
            <NavLink
              to={link.path}
              className={({ isActive }) => `
                relative px-5 py-2 text-[10px] font-black uppercase tracking-[0.25em] transition-all duration-500
                hover:text-white
                ${isActive ? 'text-indigo-400' : 'text-slate-500'}
              `}
            >
              {({ isActive }) => (
                <>
                  <span className="relative z-10">{link.name}</span>
                  {isActive && (
                    <motion.div 
                      layoutId="activePill"
                      className="absolute inset-0 bg-white/[0.03] border-b-2 border-indigo-500 rounded-sm"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </>
              )}
            </NavLink>
          </motion.div>
        ))}
      </div>

      {/* ACTION BUTTON */}
      <motion.div variants={itemVariants} className="flex items-center gap-4">
        <Link 
          to="/dashboard" 
          className="hidden sm:flex px-6 py-2.5 bg-white text-black rounded-xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-indigo-600 hover:text-white transition-all shadow-[0_15px_30px_rgba(255,255,255,0.05)] items-center gap-2 group overflow-hidden relative"
        >
          <span className="relative z-10">Log Out</span>
          <ChevronRight size={14} className="relative z-10 group-hover:translate-x-1 transition-transform" />
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity" />
        </Link>

        {/* Mobile Menu Toggle */}
        <button 
          onClick={() => setMobileOpen(!mobileOpen)}
          className="lg:hidden p-2 text-slate-400 hover:text-white transition-colors"
        >
          {mobileOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </motion.div>

      {/* MOBILE DROPDOWN */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="absolute top-full left-0 w-full bg-black/95 backdrop-blur-3xl border-b border-white/10 lg:hidden overflow-hidden"
          >
            <div className="p-8 flex flex-col gap-6">
              {navLinks.map((link) => (
                <Link 
                  key={link.name} 
                  to={link.path} 
                  onClick={() => setMobileOpen(false)}
                  className="text-lg font-bold text-slate-300 hover:text-indigo-400 transition-colors uppercase tracking-widest"
                >
                  {link.name}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
};

export default Navbar;