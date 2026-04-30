/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence, useSpring, useMotionValue, useScroll, useTransform } from 'motion/react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, MeshDistortMaterial, Sphere, PerspectiveCamera, Box as ThreeBox } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from '@studio-freight/lenis';
import { 
  Instagram, 
  Linkedin, 
  Mail, 
  MessageCircle, 
  Plus,
  ArrowRight, 
  Play, 
  Palette, 
  Monitor, 
  CheckCircle2, 
  ExternalLink,
  Github,
  Sparkles,
  Star,
  Pencil,
  PenTool,
  MousePointer2,
  Layers,
  Layout,
  Type,
  X,
  Menu,
  Upload,
  Check,
  Trash2,
  Twitter,
  Video,
  Youtube,
  Zap,
  Smartphone,
  Target,
  Share2,
  CreditCard,
  Code,
  Smartphone as Phone,
  Search,
  Globe,
  Settings,
  Image as ImageIcon,
  Heart,
  Calendar,
  Clock,
  MapPin,
  Send,
  Download,
  Info,
  AlertCircle,
  BookOpen,
  Tag,
  Box
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { collection, query, onSnapshot, getDocs, doc, deleteDoc, serverTimestamp, updateDoc, orderBy, addDoc, arrayUnion } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import { AddProjectForm } from './components/AddProjectForm';
import { cn } from './lib/utils';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

gsap.registerPlugin(ScrollTrigger);

// --- 3D Background Component ---
const Rig = ({ children }: { children: React.ReactNode }) => {
  const { camera, mouse } = useThree();
  const vec = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    camera.position.lerp(vec.set(mouse.x * 2, mouse.y * 2, 10), 0.05);
    camera.lookAt(0, 0, 0);
  });
  return <>{children}</>;
};

const InteractiveBackground = () => {
  return (
    <div className="fixed inset-0 -z-10 bg-white">
      <Canvas shadows dpr={[1, 2]}>
        <PerspectiveCamera makeDefault position={[0, 0, 10]} fov={50} />
        <ambientLight intensity={1} />
        <pointLight position={[10, 10, 10]} intensity={2} color="#00daff" />
        <pointLight position={[-10, -10, 5]} intensity={1} color="#d2ff00" />
        <spotLight position={[0, 5, 10]} angle={0.15} penumbra={1} intensity={2} castShadow />
        
        <Rig>
          <Float speed={2} rotationIntensity={2} floatIntensity={2}>
            <Sphere args={[1.5, 64, 64]} position={[5, 2, -5]}>
              <MeshDistortMaterial color="#00daff" speed={2} distort={0.3} radius={1} />
            </Sphere>
          </Float>

          <Float speed={1.5} rotationIntensity={1} floatIntensity={3}>
            <Sphere args={[1.2, 64, 64]} position={[-6, -4, -10]}>
              <MeshDistortMaterial color="#d2ff00" speed={1.5} distort={0.5} radius={1} />
            </Sphere>
          </Float>

          <Float speed={3} rotationIntensity={3} floatIntensity={1}>
            <ThreeBox args={[1.5, 1.5, 1.5]} position={[-2, 3, -12]} rotation={[Math.PI / 4, 0, Math.PI / 4]}>
              <MeshDistortMaterial color="#ff00e5" speed={5} distort={0.1} radius={0.5} />
            </ThreeBox>
          </Float>

          <Float speed={4} rotationIntensity={4} floatIntensity={2}>
            <ThreeBox args={[0.8, 0.8, 0.8]} position={[6, -2, -6]} rotation={[0, Math.PI / 3, 0]}>
              <MeshDistortMaterial color="#ffde00" speed={2} distort={0.4} radius={0.3} />
            </ThreeBox>
          </Float>
        </Rig>
      </Canvas>
    </div>
  );
};

// --- Validation Schemas ---
const contactSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email"),
  phone: z.string().optional(),
  city: z.string().optional(),
  design_service: z.string().optional(),
  digital_service: z.string().optional(),
  message: z.string().min(10, "Tell me a bit more about your project (min 10 chars)"),
});

type ContactFormData = z.infer<typeof contactSchema>;

// --- Types ---
interface Project {
  id: string;
  title: string;
  category: 'Branding' | 'Video';
  image: string;
  description: string;
  gallery?: string[];
  createdAt?: any;
}

// --- Interaction Hooks & Components ---

// Optimized Mouse Position Hook using Motion Values (Zero Re-renders)
const useCursorPosition = () => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  useEffect(() => {
    const handleMove = (e: MouseEvent | TouchEvent) => {
      const clientX = 'clientX' in e ? e.clientX : e.touches[0]?.clientX;
      const clientY = 'clientY' in e ? e.clientY : e.touches[0]?.clientY;
      
      if (clientX !== undefined && clientY !== undefined) {
        x.set(clientX);
        y.set(clientY);
      }
    };
    
    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('touchmove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('touchmove', handleMove);
    };
  }, [x, y]);

  return { x, y };
};

const CustomCursor = () => {
  const { x, y } = useCursorPosition();
  const [isHovering, setIsHovering] = useState(false);
  const [cursorText, setCursorText] = useState("");
  const [isActive, setIsActive] = useState(false);
  const [colorIndex, setColorIndex] = useState(0);
  
  const colors = ["#00daff", "#d2ff00", "#ff00e5", "#ffde00"];
  const currentColor = colors[colorIndex % colors.length];

  // Ultra-responsive springs ONLY for the trailing decorative elements
  const springConfig = { stiffness: 1000, damping: 50, mass: 0.1 };
  const auraX = useSpring(x, springConfig);
  const auraY = useSpring(y, springConfig);

  // We use raw x and y MotionValues for the main dot to ensure ZERO LAG (Instant Follow)
  
  useEffect(() => {
    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const isClickable = target.closest('button, a, .cursor-pointer, input, textarea');
      if (isClickable) {
        setIsHovering(true);
        setColorIndex(prev => prev + 1);
      } else {
        setIsHovering(false);
      }
      
      const hoverText = target.closest('[data-cursor]')?.getAttribute('data-cursor');
      setCursorText(hoverText || "");
    };

    const handleInteractionStart = () => {
      setIsActive(true);
      setColorIndex(prev => prev + 1);
    };
    const handleInteractionEnd = () => {
      setIsActive(false);
      setIsHovering(false);
    };

    const handleGlobalClick = () => {
      setColorIndex(prev => prev + 1);
    };

    window.addEventListener('mouseover', handleMouseOver);
    window.addEventListener('touchstart', handleInteractionStart, { passive: true });
    window.addEventListener('touchend', handleInteractionEnd);
    window.addEventListener('mousedown', handleInteractionStart);
    window.addEventListener('mouseup', handleInteractionEnd);
    window.addEventListener('click', handleGlobalClick);

    return () => {
      window.removeEventListener('mouseover', handleMouseOver);
      window.removeEventListener('touchstart', handleInteractionStart);
      window.removeEventListener('touchend', handleInteractionEnd);
      window.removeEventListener('mousedown', handleInteractionStart);
      window.removeEventListener('mouseup', handleInteractionEnd);
      window.removeEventListener('click', handleGlobalClick);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden">
      {/* Outer Floating Aura - Massive & Super Colorful */}
      <motion.div
        style={{ x: auraX, y: auraY, backgroundColor: currentColor }}
        animate={{
          scale: isHovering ? 5 : isActive ? 4 : 3,
          opacity: isActive ? 0.4 : 0.2,
        }}
        className="w-32 h-32 absolute -left-16 -top-16 rounded-full blur-[50px] transition-colors duration-300 will-change-transform"
      />

      {/* ZERO-LAG MAIN DOT (Uses direct MotionValues x/y) */}
      <motion.div
        style={{ 
          x: x, 
          y: y,
          backgroundColor: isActive ? "#fff" : currentColor,
          boxShadow: `0 0 30px ${currentColor}`,
          left: -15, // Centering 30px dot
          top: -15
        }}
        animate={{ 
          scale: isHovering ? 1.8 : isActive ? 1.4 : 1,
        }}
        className="w-[30px] h-[30px] absolute rounded-full border-4 border-black transition-all duration-100 flex items-center justify-center overflow-hidden will-change-transform"
      >
        <div className="w-2 h-2 bg-black rounded-full" />
        
        {/* Hover Text moved to the main dot area for better visibility without the box */}
        <AnimatePresence>
          {isHovering && cursorText && (
            <motion.span 
              initial={{ opacity: 0, scale: 0.5, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.5, y: 10 }}
              className="text-[10px] font-black uppercase text-white leading-none whitespace-nowrap absolute -top-12 font-mono bg-black px-2 py-1 border-2 border-white shadow-[4px_4px_0_0_rgba(0,0,0,0.2)]"
            >
              {cursorText}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

const ScrollProgress = () => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const totalScroll = document.documentElement.scrollHeight - window.innerHeight;
      const currentScroll = window.scrollY;
      setProgress((currentScroll / totalScroll) * 100);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="fixed top-0 left-0 w-full h-2 z-[9001] pointer-events-none flex">
      <motion.div 
        className="h-full bg-brutal-cyan border-b-2 border-r-2 border-black"
        style={{ width: `${progress}%` }}
      />
      <div className="flex-1 bg-white/20 backdrop-blur-sm border-b-2 border-black" />
    </div>
  );
};

const Magnetic = ({ children, strength = 0.3 }: { children: React.ReactNode, strength?: number }) => {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const ref = React.useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!ref.current) return;
    const { left, top, width, height } = ref.current.getBoundingClientRect();
    const centerX = left + width / 2;
    const centerY = top + height / 2;
    const moveX = (e.clientX - centerX) * strength;
    const moveY = (e.clientY - centerY) * strength;
    setPosition({ x: moveX, y: moveY });
  };

  const handleMouseLeave = () => {
    setPosition({ x: 0, y: 0 });
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{ x: position.x, y: position.y }}
      transition={{ type: "spring", stiffness: 150, damping: 15, mass: 0.1 }}
    >
      {children}
    </motion.div>
  );
};

const SectionReveal = ({ children, className }: { children: React.ReactNode, className?: string }) => (
  <motion.div
    initial={{ opacity: 0, y: 50 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-100px" }}
    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
    className={className}
  >
    {children}
  </motion.div>
);

// --- Mock Data Removed ---

// --- Components ---

// --- Components ---

const Logo = ({ className, size = "md" }: { className?: string; size?: "nano" | "micro" | "tiny" | "xs" | "sm" | "md" | "lg" }) => {
  const sizes = {
    nano: "text-[12px]",
    micro: "text-[16px]",
    tiny: "text-[18px]",
    xs: "text-[20px]",
    sm: "text-[22px] md:text-[28px]",
    md: "text-[32px] md:text-[48px]",
    lg: "text-[10vw] lg:text-[14vw]"
  };

  return (
    <Magnetic strength={0.2}>
      <motion.div 
        whileHover={{ y: -1 }}
        data-cursor="HOME"
        className={cn("inline-flex items-center select-none cursor-pointer group", className)}
      >
        <div className="relative font-black italic uppercase tracking-tighter leading-none flex items-center">
          <span className={cn("relative z-10 transition-all duration-300 group-hover:tracking-normal", sizes[size])}>
            Kamran
          </span>
          <div className="ml-0.5 mb-1">
            <motion.div 
              animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className={cn("bg-brutal-cyan rounded-full", size === "nano" ? "w-1 h-1" : "w-2 h-2")} 
            />
          </div>
          <motion.div 
            initial={{ width: 0 }}
            whileHover={{ width: '105%' }}
            className="absolute -bottom-0.5 -left-1 h-[15%] bg-brutal-lime/60 -z-0 transition-all duration-300"
          />
        </div>
      </motion.div>
    </Magnetic>
  );
};

const StampCard = ({ children, className, rotation = "-2deg" }: { children: React.ReactNode; className?: string; rotation?: string; key?: string | number }) => (
  <motion.div 
    initial={{ opacity: 0, scale: 0.9, rotate: rotation }}
    whileInView={{ opacity: 1, scale: 1, rotate: rotation }}
    whileHover={{ scale: 1.05, rotate: "1deg" }}
    viewport={{ once: true }}
    className={cn("brutal-stamp shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] bg-white relative overflow-hidden", className)}
  >
    {children}
  </motion.div>
);

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  
  const links = [
    { name: 'Home', href: '#home' },
    { name: 'About', href: '#about' },
    { name: 'Portfolio', href: '#portfolio' },
    { name: 'Services', href: '#services' },
    { name: 'Contact', href: '#contact' },
  ];

  return (
    <nav className="w-full z-[100] py-0 px-0 flex justify-between items-center bg-white border-b-4 md:border-b-6 border-black h-16 md:h-24 px-4 md:px-12 relative shadow-[0_4px_0_0_#000] md:shadow-[0_8px_0_0_#000]">
      
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex items-center gap-4"
      >
        <Logo size="sm" />
      </motion.div>
      
      <motion.div 
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex items-center h-full"
      >
        {/* Desktop Only Navigation */}
        <div className="hidden lg:flex items-center h-full border-x-4 border-black px-12 gap-12 bg-gray-50">
          {links.slice(0, 4).map((link) => (
            <motion.a
              key={link.name}
              href={link.href}
              whileHover={{ scale: 1.1, skewX: "-10deg" }}
              className="text-sm font-black uppercase tracking-tighter hover:text-brutal-cyan transition-colors relative group"
            >
              {link.name}
              <span className="absolute -bottom-1 left-0 w-0 h-1 bg-black transition-all group-hover:w-full" />
            </motion.a>
          ))}
        </div>
        
        <div className="hidden lg:flex items-center gap-6 pl-8 md:pl-12">
          {/* Social icons in header */}
          <div className="flex items-center gap-4">
             <motion.a whileHover={{ y: -4, color: "#3efa64" }} href="https://www.instagram.com/kami_niz?igsh=Y3FyMjYya3FrNG84" target="_blank" rel="noopener noreferrer" className="p-2 border-2 border-transparent hover:border-black transition-all"><Instagram size={18} /></motion.a>
             <motion.a whileHover={{ y: -4, color: "#3efa64" }} href="https://www.linkedin.com/in/kamran-ali-548302406/?skipRedirect=true" target="_blank" rel="noopener noreferrer" className="p-2 border-2 border-transparent hover:border-black transition-all"><Linkedin size={18} /></motion.a>
          </div>

          <Magnetic strength={0.2}>
            <motion.a 
              href="#contact"
              whileHover={{ scale: 1.05, x: -4, y: -4 }}
              whileTap={{ scale: 0.95 }}
              data-cursor="GOTO"
              className="relative px-8 py-3 bg-black text-white font-black uppercase italic text-xs tracking-widest shadow-[8px_8px_0px_0px_#3efa64] hover:shadow-none transition-all flex items-center gap-3 group overflow-hidden border-2 border-black cursor-pointer"
            >
              <span className="relative z-10 group-hover:text-black">HIRE_KAMRAN</span>
              <Sparkles size={16} className="relative z-10 group-hover:text-black" />
              <div className="absolute inset-0 bg-brutal-lime translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
            </motion.a>
          </Magnetic>
        </div>

        {/* Mobile/Tablet Menu Button */}
        <motion.button 
          onClick={() => setIsOpen(!isOpen)}
          whileTap={{ scale: 0.9 }}
          className="lg:hidden p-3 bg-black text-white border-2 border-black shadow-[4px_4px_0_0_#3efa64] active:shadow-none transition-all flex items-center justify-center ml-4"
        >
          {isOpen ? <X size={24} /> : <Menu size={24} />}
        </motion.button>
      </motion.div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-full left-0 w-full bg-white border-b-6 border-black z-50 flex flex-col p-8 gap-6 shadow-[0_15px_30px_rgba(0,0,0,0.1)] lg:hidden"
          >
            {links.map((link, i) => (
              <motion.a 
                key={link.name} 
                href={link.href} 
                onClick={() => setIsOpen(false)}
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: i * 0.1 }}
                className="text-4xl font-black italic uppercase tracking-tighter hover:text-brutal-cyan transition-colors"
                whileHover={{ x: 10 }}
              >
                {link.name}
              </motion.a>
            ))}
            
            <div className="flex gap-6 mt-4 pt-6 border-t-2 border-black/10">
               <a href="https://www.instagram.com/kami_niz?igsh=Y3FyMjYya3FrNG84" target="_blank" rel="noopener noreferrer" className="p-3 bg-black text-white border-2 border-black shadow-[4px_4px_0_0_#3efa64]"><Instagram size={20} /></a>
               <a href="https://www.linkedin.com/in/kamran-ali-548302406/?skipRedirect=true" target="_blank" rel="noopener noreferrer" className="p-3 bg-black text-white border-2 border-black shadow-[4px_4px_0_0_#3efa64]"><Linkedin size={20} /></a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

const Hero = () => {
  return (
    <section id="home" className="relative flex flex-col items-center pt-16 pb-10 overflow-hidden bg-transparent">
      {/* Dynamic Background Texture Removed */}

      {/* Floating Header Items */}
      <div className="container mx-auto px-6 z-10 relative flex flex-col items-center">
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-16 relative"
        >
          {/* Floating Illustration Badge */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="absolute -top-8 -right-24 w-36 h-36 border-[4px] border-black rounded-full bg-brutal-lime z-20 shadow-[6px_6px_0_0_black] hidden md:flex items-center justify-center overflow-hidden"
          >
             <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative w-full h-full">
                   {/* Pencils and Pens orbiting */}
                   <div className="absolute top-4 left-1/2 -translate-x-1/2">
                      <Pencil className="w-8 h-8 rotate-[45deg] text-black fill-white" />
                   </div>
                   <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                      <PenTool className="w-8 h-8 rotate-[225deg] text-black fill-white" />
                   </div>
                   <div className="absolute left-4 top-1/2 -translate-y-1/2">
                      <MousePointer2 className="w-8 h-8 rotate-[-90deg] text-black fill-white" />
                   </div>
                   <div className="absolute right-4 top-1/2 -translate-y-1/2">
                      <Layers className="w-8 h-8 rotate-[90deg] text-black fill-white" />
                   </div>
                   {/* Center Icon */}
                   <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-12 h-12 bg-black border-2 border-white rounded-full flex items-center justify-center shadow-lg">
                         <span className="text-brutal-cyan text-xl font-bold">KN</span>
                      </div>
                   </div>
                </div>
             </div>
          </motion.div>

          <motion.div 
            whileHover={{ scale: 1.1, rotate: "2deg" }}
            className="bg-black text-brutal-cyan px-4 md:px-6 py-2 mb-6 inline-block rotate-[-2deg] border-[2px] md:border-[3px] border-black shadow-[4px_4px_0_0_black] cursor-help transition-all group/badge"
          >
             <p className="text-[10px] md:text-sm font-black uppercase tracking-widest leading-none group-hover/badge:text-brutal-lime transition-colors">
                Graphic Designer <span className="text-white mx-1 text-[8px] md:text-[10px]">.</span> Artist <span className="text-white mx-1 text-[8px] md:text-[10px]">.</span> Video Editor
             </p>
          </motion.div>
          <Magnetic strength={0.1}>
            <motion.h2 
              whileHover={{ 
                scale: 1.02, 
                rotate: "1deg",
                backgroundColor: "#000",
              }}
              data-cursor="LEGEND"
              transition={{ type: "spring", stiffness: 400, damping: 10 }}
              className="text-6xl sm:text-7xl md:text-8xl lg:text-[11rem] font-black italic bg-white inline-block px-4 sm:px-8 py-6 sm:py-10 border-[4px] md:border-[6px] border-black brutal-border leading-[0.85] cursor-default transition-colors duration-300 group shadow-[8px_8px_0_0_#000] md:shadow-[12px_12px_0_0_#000] hover:shadow-[16px_16px_0_0_#3efa64] md:hover:shadow-[20px_20px_0_0_#3efa64]"
            >
              <span className="text-brutal-cyan block drop-shadow-[4px_4px_0_rgba(0,0,0,1)] group-hover:text-brutal-lime transition-colors duration-300 group-hover:drop-shadow-[6px_6px_0_#fff]">KAMRAN</span>
              <span className="text-brutal-lime block drop-shadow-[4px_4px_0_rgba(0,0,0,1)] group-hover:text-brutal-cyan transition-colors duration-300 group-hover:drop-shadow-[6px_6px_0_#fff]">NIZAMANI</span>
            </motion.h2>
          </Magnetic>
        </motion.div>

      </div>
      
      {/* Marquees moved below the container for true full-width experience */}
      <div className="w-full relative h-[450px] -mt-20 md:-mt-32 mb-10 flex items-center justify-center overflow-hidden pointer-events-none">
        {/* Marquee 1 - Moves Left */}
        <div className="absolute w-[160vw] md:w-[140vw] rotate-[12deg] bg-brutal-lime border-y-[4px] md:border-y-[6px] border-black py-4 md:py-6 z-0 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.15)] flex items-center">
          <motion.div 
            animate={{ x: [0, -1000] }}
            transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
            className="flex whitespace-nowrap"
          >
            {[...Array(10)].map((_, i) => (
              <span key={i} className="text-2xl md:text-5xl font-black italic uppercase px-8 md:px-16 flex items-center">
                Logo Design <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Brand Identity <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Social Media <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Banner / Cover <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Poster / Flyer <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Business Card <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Brochure / Print <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> T-Shirt <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Packaging <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span>
              </span>
            ))}
          </motion.div>
        </div>

        {/* Marquee 2 - Moves Right */}
        <div className="absolute w-[160vw] md:w-[140vw] rotate-[-10deg] bg-brutal-cyan border-y-[4px] md:border-y-[6px] border-black py-4 md:py-6 z-10 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.15)] flex items-center">
          <motion.div 
            animate={{ x: [-1000, 0] }}
            transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
            className="flex whitespace-nowrap"
          >
            {[...Array(10)].map((_, i) => (
              <span key={i} className="text-2xl md:text-5xl font-black italic uppercase px-8 md:px-16 flex items-center">
                Video Editing <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> YouTube Content <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Motion Graphics <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Reels / Shorts <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Thumbnail Design <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span> Ad Creatives <span className="mx-4 md:mx-8 scale-150 opacity-20">•</span>
              </span>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
};

const ProjectModal = ({ project, onClose }: { project: Project; onClose: () => void }) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [galleryItems, setGalleryItems] = useState<{id: string, image: string}[]>([]);
  const [showPasswordInput, setShowPasswordInput] = useState<{type: 'delete' | 'add', index?: number} | null>(null);
  const [passwordInput, setPasswordInput] = useState('');

  useEffect(() => {
    // Fetch gallery subcollection
    const q = query(
      collection(db, 'projects', project.id, 'gallery'),
      orderBy('createdAt', 'asc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(doc => ({
        id: doc.id,
        image: doc.data().image as string
      }));
      setGalleryItems(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `projects/${project.id}/gallery`);
    });

    return () => unsubscribe();
  }, [project.id]);

  useEffect(() => {
    // Lock background scroll completely
    const originalBodyStyle = document.body.style.overflow;
    const originalHtmlStyle = document.documentElement.style.overflow;
    
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    
    // Stop Lenis if active
    if ((window as any).lenis) (window as any).lenis.stop();
    
    return () => {
      document.documentElement.style.overflow = originalHtmlStyle;
      document.body.style.overflow = originalBodyStyle;
      // Restart Lenis
      if ((window as any).lenis) (window as any).lenis.start();
    };
  }, []);

  const handleDelete = async () => {
    if (passwordInput !== 'kamran@studio') {
      alert("INVALID_ACCESS_KEY");
      return;
    }
    
    try {
      setIsDeleting(true);
      const projectRef = doc(db, 'projects', project.id);
      await deleteDoc(projectRef);
      onClose();
    } catch (error: any) {
      handleFirestoreError(error, OperationType.DELETE, 'projects');
    } finally {
      setIsDeleting(false);
      setShowPasswordInput(null);
    }
  };

  const handleAddToGallery = () => {
    if (passwordInput !== 'kamran@studio') {
      alert("INVALID_ACCESS_KEY");
      return;
    }

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);
    
    fileInput.onchange = async (e: any) => {
      const file = e.target.files[0];
      if (document.body.contains(fileInput)) {
        document.body.removeChild(fileInput);
      }
      
      if (!file) {
        setIsLoading(false);
        return;
      }

      if (file.size > 850 * 1024) {
        alert("FILE_TOO_LARGE. ARCHIVE_LIMIT: 850KB. PLEASE_COMPRESS.");
        setIsLoading(false);
        return;
      }
      
      try {
        setIsLoading(true);
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const base64Image = reader.result as string;
            const galleryRef = collection(db, 'projects', project.id, 'gallery');
            
            await addDoc(galleryRef, {
              image: base64Image,
              createdAt: serverTimestamp()
            });
            
            setIsLoading(false);
            setShowPasswordInput(null);
            setPasswordInput('');
            alert("GALLERY_FRAGMENT_ARCHIVED");
          } catch (err: any) {
            console.error("Firestore Upload Error:", err);
            alert("DB_SYNC_ERROR: " + err.message);
            setIsLoading(false);
          }
        };
        reader.onerror = () => {
          alert("FILE_READ_ERROR");
          setIsLoading(false);
        };
        reader.readAsDataURL(file);
      } catch (error: any) {
        console.error("Selection Error:", error);
        alert("PROCESS_ERROR");
        setIsLoading(false);
      }
    };
    
    fileInput.click();
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: '100%' }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 300 }}
      className="fixed inset-0 z-[3000] bg-white overflow-y-scroll overflow-x-hidden overscroll-contain selection:bg-brutal-lime selection:text-black"
      data-lenis-prevent
    >
      <div className="min-h-screen w-full flex flex-col items-stretch relative bg-white pb-32 overflow-x-hidden">
      <div className="fixed inset-0 pointer-events-none opacity-[0.03] z-[4000] bg-[url('https://grainy-gradients.vercel.app/noise.svg')] mix-blend-multiply" />

      {/* Security Overlay */}
      <AnimatePresence>
        {showPasswordInput && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[6000] bg-black/95 flex items-center justify-center p-4 backdrop-blur-md"
          >
            <div className="bg-white border-4 border-black p-6 md:p-10 max-w-sm w-full shadow-[12px_12px_0_0_#3efa64]">
              <h3 className="font-black italic uppercase text-2xl mb-6">SECURITY_CHECK</h3>
              <p className="text-[10px] font-black uppercase opacity-60 mb-6 tracking-widest leading-relaxed">
                SYSTEM_ACCESS_KEY_REQUIRED_FOR_{showPasswordInput.type.toUpperCase()}
              </p>
              <input 
                autoFocus
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (showPasswordInput.type === 'delete' ? handleDelete() : handleAddToGallery())}
                placeholder="PASSWORD..."
                className="w-full border-4 border-black p-4 mb-6 font-black uppercase outline-none focus:bg-brutal-lime"
              />
              <div className="flex gap-4">
                <button 
                  onClick={() => setShowPasswordInput(null)}
                  className="flex-1 border-2 border-black py-4 font-black uppercase text-xs hover:bg-red-500 hover:text-white transition-colors"
                >
                  ABORT
                </button>
                <button 
                  disabled={isLoading}
                  onClick={() => showPasswordInput.type === 'delete' ? handleDelete() : handleAddToGallery()}
                  className="flex-1 bg-black text-white py-4 font-black uppercase text-xs hover:bg-brutal-cyan transition-colors disabled:opacity-50"
                >
                  {isLoading ? 'UPLOADING...' : 'EXECUTE'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header bar - Sticky with Delete and Close */}
      <div className="sticky top-0 bg-black text-white px-4 md:px-8 py-3 flex items-center justify-between z-[3010] border-b-2 border-white/10">
        <div className="flex items-center gap-3">
           <div className="w-1.5 h-1.5 rounded-full bg-brutal-lime animate-pulse" />
           <div className="flex flex-col">
             <span className="text-[7px] font-black uppercase tracking-widest opacity-50">RECORD_NODE // {project.id?.slice(0,8)}</span>
             <span className="text-[10px] md:text-xs font-black uppercase italic truncate max-w-[120px] md:max-w-xs">{project.title}</span>
           </div>
        </div>
        
        <div className="flex items-center gap-3 md:gap-6">
          <button 
            onClick={() => setShowPasswordInput({type: 'delete'})}
            className="group flex items-center gap-2 bg-red-600 border-2 border-white/20 px-3 py-1.5 hover:bg-red-500 transition-colors"
          >
            <span className="text-[9px] font-black uppercase italic">DELETE</span>
            <X size={14} strokeWidth={3} />
          </button>
          <div className="w-[1px] h-6 bg-white/20" />
          <button 
            onClick={onClose}
            className="hover:text-brutal-lime transition-colors flex items-center gap-2"
          >
            <span className="text-[10px] font-black uppercase italic">CLOSE_X</span>
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 bg-white selection:bg-brutal-lime selection:text-black">
        <div className="max-w-4xl mx-auto px-4 md:px-12 py-10 md:py-16 space-y-12">
          
          {/* Top Row: Name */}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.4em] opacity-40 block">{project.category} // PROJECT_ARCHIVE</span>
            <h1 className="text-4xl md:text-7xl font-black italic uppercase tracking-tighter leading-[0.9] drop-shadow-[2px_2px_0_#3efa64]">
              {project.title}
            </h1>
          </div>

          <div className="h-2 bg-black" />

          {/* Featured Image - Box Pattern with Object Fit Cover */}
          <div className="relative group">
            <div className="absolute -inset-4 border-4 border-black bg-black shadow-[12px_12px_0_0_#eee] -z-10 group-hover:shadow-[4px_4px_0_0_#eee] transition-all" />
            <div className="aspect-[16/10] bg-gray-100 border-4 border-black overflow-hidden relative">
              <img 
                src={project.image} 
                alt={project.title} 
                className="w-full h-full object-cover grayscale-[0.5] group-hover:grayscale-0 transition-all duration-1000"
              />
              <div className="absolute top-4 left-4 bg-black text-white px-4 py-2 font-black italic uppercase text-[10px] tracking-widest z-10 border-2 border-white/20">
                Featured Image
              </div>
            </div>
          </div>

          <div className="h-[2px] bg-black/10" />

          {/* Description Section */}
          <section className="space-y-6">
            <h3 className="text-xl md:text-2xl font-black italic uppercase tracking-tighter">Description</h3>
            <div className="prose prose-lg max-w-none">
              <p className="text-lg md:text-xl font-bold leading-relaxed text-black/80 font-sans tracking-tight whitespace-pre-wrap">
                {project.description}
              </p>
            </div>
          </section>

          <div className="h-[2px] bg-black" />

          {/* Gallery Section */}
          <section className="space-y-12 pb-24">
            <div className="flex items-center justify-between">
              <h3 className="text-2xl md:text-4xl font-black italic uppercase tracking-tighter">Gallery:</h3>
              <span className="font-mono text-[10px] opacity-40 lowercase">{(galleryItems.length + (project.gallery?.length || 0))} items found</span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-12">
              {/* Render legacy gallery if any */}
              {project.gallery?.map((img, i) => (
                <div key={`legacy-${i}`} className="group flex flex-col gap-4">
                  <div className="aspect-square border-4 border-black bg-white shadow-[10px_10px_0_0_#000] overflow-hidden group-hover:shadow-none group-hover:translate-x-1 group-hover:translate-y-1 transition-all">
                    <img src={img} alt={`Gallery ${i}`} className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-500" />
                  </div>
                  <div className="flex justify-between items-center opacity-40 group-hover:opacity-100 transition-opacity">
                     <span className="text-[8px] font-black italic uppercase tracking-widest">Fragment_Legacy_0{i+1}</span>
                     <span className="text-[8px] font-mono">OBJECT_FIT // CONTAIN</span>
                  </div>
                </div>
              ))}

              {/* Render subcollection gallery */}
              {galleryItems.map((item, i) => (
                <div key={`sub-${item.id}`} className="group flex flex-col gap-4">
                  <div className="aspect-square border-4 border-black bg-gray-50 shadow-[10px_10px_0_0_#000] overflow-hidden group-hover:shadow-none group-hover:translate-x-1 group-hover:translate-y-1 transition-all relative">
                    <img src={item.image} alt={`Gallery Fragment ${i}`} className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={async () => {
                          const key = prompt("ADMIN_KEY_REQUIRED_FOR_FRAGMENT_DELETE:");
                          if (key === 'kamran@studio') {
                            try {
                              await deleteDoc(doc(db, 'projects', project.id!, 'gallery', item.id));
                            } catch (e) {
                              alert("DELETE_FAILED");
                            }
                          }
                        }}
                        className="bg-red-600 text-white p-2 border-2 border-black hover:bg-black transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center opacity-40 group-hover:opacity-100 transition-opacity">
                     <span className="text-[8px] font-black italic uppercase tracking-widest">Fragment_0{i+1}_{item.id.slice(0,4)}</span>
                     <span className="text-[8px] font-mono">FRAG_ID_{item.id.slice(0,6)}</span>
                  </div>
                </div>
              ))}
              
              {/* Add Gallery Button */}
              <button
                onClick={() => setShowPasswordInput({type: 'add'})}
                className="aspect-square border-4 border-black border-dashed bg-white flex flex-col items-center justify-center p-8 text-center group hover:bg-brutal-lime/10 transition-colors shadow-[10px_10px_0_0_#eee]"
              >
                <div className="w-20 h-20 border-4 border-black border-dashed flex items-center justify-center mb-6 group-hover:rotate-90 transition-transform">
                  <Plus size={40} />
                </div>
                <div className="space-y-1">
                  <h4 className="font-black italic uppercase text-xl leading-none">Add gallery</h4>
                  <p className="text-[9px] font-bold uppercase opacity-30 mt-2">Plus Security Check</p>
                </div>
              </button>
            </div>
          </section>

          {/* Footer Navigation */}
          <div className="border-t-8 border-black pt-16 pb-12 flex flex-col items-center">
             <button 
               onClick={onClose}
               className="group flex items-center gap-6 font-black italic uppercase text-3xl md:text-5xl tracking-tighter hover:text-brutal-cyan transition-colors"
             >
               <ArrowRight className="rotate-180 group-hover:-translate-x-4 transition-transform w-8 h-8 md:w-12 md:h-12" />
               Return_Home
             </button>
          </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

const ProjectCard = ({ project, idx, onClick }: { project: Project; idx: number; onClick: () => void }) => {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      onClick={onClick}
      className="group cursor-pointer relative"
      data-cursor="LOOK"
    >
      <div className="relative mb-6 md:mb-8 overflow-hidden">
        <Magnetic strength={0.05}>
          <div className="relative">
            <div className="absolute inset-0 bg-brutal-cyan border-2 md:border-4 border-black translate-x-2 translate-y-2 md:translate-x-4 md:translate-y-4 -z-10 group-hover:translate-x-3 group-hover:translate-y-3 md:group-hover:translate-x-6 md:group-hover:translate-y-6 transition-transform duration-500" />
            <div className="absolute top-3 md:top-4 right-3 md:right-4 z-20 bg-black text-white px-2 md:px-3 py-0.5 md:py-1 font-black text-[8px] md:text-[10px] uppercase tracking-widest rotate-2 group-hover:rotate-0 transition-transform">
               {project.category}
            </div>
            
            <div className="border-[4px] md:border-[6px] border-black bg-gray-50 overflow-hidden shadow-[8px_8px_0_0_black] md:shadow-[12px_12px_0_0_black] aspect-[4/3] relative">
              <motion.img 
                src={project.image} 
                alt={project.title} 
                whileHover={{ scale: 1.05, rotate: 1 }}
                transition={{ duration: 0.6 }}
                className="w-full h-full object-contain transition-transform duration-700 font-bold"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center">
                <div className="bg-white text-black font-black italic px-8 py-3 translate-y-4 group-hover:translate-y-0 transition-transform duration-500 brutal-border flex items-center gap-2">
                  VIEW ARCHIVE <ArrowRight size={18} />
                </div>
              </div>
            </div>
          </div>
        </Magnetic>
      </div>

      <div className="space-y-3">
        <h4 className="text-3xl md:text-4xl font-black italic uppercase leading-none tracking-tighter group-hover:text-brutal-cyan transition-colors truncate">
          {project.title}
        </h4>
      </div>
    </motion.div>
  );
};

const Portfolio = ({ selectedProject, setSelectedProject }: { selectedProject: Project | null; setSelectedProject: (p: Project | null) => void }) => {
  const [showMore, setShowMore] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const q = query(collection(db, 'projects'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const projectsData = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      })).sort((a: any, b: any) => {
        // Manual sort in JS instead of Firestore query to avoid index requirement
        // New projects with serverTimestamp will have null createdAt momentarily;
        // set them to a high value so they appear at the top.
        const timeA = a.createdAt?.seconds || (Date.now() / 1000 + 1000); 
        const timeB = b.createdAt?.seconds || (Date.now() / 1000 + 1000);
        return timeB - timeA;
      }) as Project[];
      setProjects(projectsData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching projects:", error);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const visibleProjects = showMore ? projects : projects.slice(0, 6);

  return (
    <section id="portfolio" className="py-32 md:py-48 border-b-4 border-black bg-shift">
      <div className="container mx-auto px-4 md:px-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-16 md:mb-24 gap-8 md:gap-12">
          <div className="space-y-4">
             <div className="inline-flex items-center gap-2 bg-black text-brutal-lime px-3 py-1 text-[10px] font-black uppercase tracking-widest">
                <Star size={12} fill="currentColor" /> SELECTED WORK
             </div>
             <h2 className="text-5xl sm:text-6xl md:text-8xl lg:text-9xl font-black italic uppercase leading-[0.8] tracking-tighter">
                MY <br /> 
                <span className="text-brutal-cyan text-outline-brutal">PORTFOLIO</span>
             </h2>
             <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 sm:gap-6 mt-8">
                <div className="portfolio-action-btn w-full sm:w-auto">
                  <AddProjectForm onProjectAdded={() => {}} />
                </div>
                <motion.a 
                  href="https://www.behance.net/kameannizamani"
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ scale: 1.05, rotate: 2 }}
                  className="px-6 py-3 bg-brutal-cyan border-4 border-black text-black font-black uppercase italic text-xs tracking-widest shadow-[6px_6px_0_0_black] hover:shadow-none transition-all flex items-center justify-center gap-2 group h-[52px]"
                >
                  View all on Behance <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                </motion.a>
             </div>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-16 h-16 border-8 border-black border-t-brutal-cyan animate-spin" />
            <p className="text-xs font-black uppercase tracking-widest">SYNCHRONIZING_DATA...</p>
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-20 border-4 border-black border-dashed bg-black/5">
             <p className="text-4xl font-black italic uppercase tracking-tighter opacity-20">NO ARCHIVES FOUND</p>
             <p className="text-xs font-bold uppercase tracking-widest opacity-40 mt-4">USE THE FORM TO INJECT NEW DATA</p>
          </div>
        ) : (
          <div className="max-w-5xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-20">
              <AnimatePresence mode="popLayout">
                {visibleProjects.map((project, idx) => {
                  const isThirdRowLastItem = idx === 6; 

                  return (
                    <motion.div 
                      key={project.id} 
                      className={cn(
                        "flex flex-col",
                        (showMore && isThirdRowLastItem && projects.length === 7) ? "md:col-span-2 md:mx-auto md:w-1/2" : ""
                      )}
                    >
                      <ProjectCard project={project} idx={idx} onClick={() => setSelectedProject(project)} />
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        )}

        {!showMore && projects.length > 6 && (
          <div className="mt-32 pt-16 border-t-2 border-black/10 text-center">
             <motion.button 
               whileHover={{ scale: 1.05 }}
               onClick={() => setShowMore(true)}
               className="px-12 py-5 bg-black text-white font-black italic uppercase text-lg tracking-widest hover:bg-brutal-cyan hover:text-black transition-all brutal-border flex items-center gap-4 mx-auto"
             >
                VIEW MORE PROJECTS <ArrowRight size={24} />
             </motion.button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {selectedProject && (
          <ProjectModal project={selectedProject} onClose={() => setSelectedProject(null)} />
        )}
      </AnimatePresence>
    </section>
  );
};


const About = () => (
  <section id="about" className="pt-10 md:pt-20 pb-24 md:pb-40 bg-white/80 backdrop-blur-md overflow-hidden border-b-[6px] border-black">
    <div className="container mx-auto px-4 md:px-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 md:gap-16 lg:gap-24 items-start">
        {/* Image Side */}
        <div className="lg:col-span-5 relative w-full">
          <Magnetic strength={0.1}>
            <div className="relative z-10 group" data-cursor="PROFILE">
               {/* Decorative Background Planes */}
               <div className="absolute inset-0 bg-brutal-cyan border-4 border-black translate-x-4 translate-y-4 md:translate-x-6 md:translate-y-6 -z-10 group-hover:translate-x-6 group-hover:translate-y-6 md:group-hover:translate-x-8 md:group-hover:translate-y-8 transition-transform duration-500" />
               <div className="absolute inset-0 bg-brutal-lime border-4 border-black -translate-x-3 -translate-y-3 md:-translate-x-4 md:-translate-y-4 -z-20 opacity-30 group-hover:-translate-x-4 group-hover:-translate-y-4 md:group-hover:-translate-x-6 md:group-hover:-translate-y-6 transition-transform duration-500" />
               
               <div className="border-[4px] md:border-[6px] border-black bg-white overflow-hidden relative aspect-[4/5] shadow-[12px_12px_0_0_black] md:shadow-[20px_20px_0_0_black]">
                 <img 
                   src="https://instagram.fkhi22-1.fna.fbcdn.net/v/t51.82787-15/623868950_18055980668385858_7117706278858347123_n.webp?_nc_cat=110&ig_cache_key=MzQ0MjI0NDY5NzY4NzUwMDYzOA%3D%3D.3-ccb7-5&ccb=7-5&_nc_sid=58cdad&efg=eyJ2ZW5jb2RlX3RhZyI6InhwaWRzLjg1MngxMDY1LnNkci5DMyJ9&_nc_ohc=bGH7-CSX8S8Q7kNvwFM9NGe&_nc_oc=Adooqy1h2-D3Ujkyc-Z-W-oIqssBydrGBam-O8YKrf-zlZ2rlSa0XfZxuhCARhOBlBw&_nc_ad=z-m&_nc_cid=0&_nc_zt=23&_nc_ht=instagram.fkhi22-1.fna&_nc_gid=qFvlkhyu9tCFq1TymjFWPQ&_nc_ss=7a22e&oh=00_Af0tJtCRhOGyraEpjrbaFoowVocpybwRZpIXcucgLK5KEA&oe=69F8D6CB" 
                   alt="Kamran Nizamani" 
                   referrerPolicy="no-referrer"
                   className="w-full h-full object-cover grayscale brightness-105 contrast-110 group-hover:grayscale-0 group-hover:scale-105 transition-all duration-700 ease-out" 
                   onError={(e) => {
                     (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/kamran/800/1200';
                   }}
                 />
               </div>
            </div>
          </Magnetic>

          {/* Floating Badges */}
          <motion.div 
            animate={{ rotate: [3, 0, 3], y: [0, -5, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-6 md:-top-12 -right-4 md:-right-8 w-32 h-32 md:w-48 md:h-48 border-[4px] md:border-[6px] border-black bg-yellow-400 flex flex-col items-center justify-center text-center p-4 md:p-6 z-20 shadow-[6px_6px_0_0_black] md:shadow-[8px_8px_0_0_black] rotate-[5deg]"
          >
             <h4 className="text-4xl md:text-6xl font-black italic leading-none mb-1">04+</h4>
             <p className="text-[10px] md:text-xs font-black uppercase tracking-tighter">YEARS EXPERIENCE</p>
          </motion.div>

          <div className="absolute -bottom-8 md:-bottom-12 -left-6 md:-left-10 bg-brutal-lime text-black border-[4px] md:border-[6px] border-black p-4 md:p-6 z-20 shadow-[6px_6px_0_0_black] md:shadow-[10px_10px_0_0_black] rotate-[-5deg]">
             <p className="text-xs md:text-sm font-black uppercase tracking-widest leading-none flex items-center gap-2 md:gap-3">
                <span className="w-2 h-2 md:w-3 md:h-3 bg-red-600 rounded-full animate-ping" />
                AVAILABILITY: OPEN
             </p>
          </div>
        </div>
        
        {/* Content Side */}
        <div className="lg:col-span-7 flex flex-col gap-10 md:gap-12 lg:pt-10">
          <div className="space-y-6 md:space-y-8">
             <div className="inline-flex items-center gap-4 bg-black text-white px-4 md:px-6 py-2 md:py-2.5 shadow-[4px_4px_0_0_#d2ff00] md:shadow-[6px_6px_0_0_#d2ff00] rotate-[-1deg]">
                <div className="w-2 h-2 md:w-3 md:h-3 bg-brutal-lime rounded-full animate-pulse" />
                <p className="text-[10px] md:text-xs font-black uppercase tracking-[0.4em]">Who I Am</p>
             </div>
             
             <h2 className="text-3xl sm:text-4xl md:text-5xl font-black italic uppercase leading-tight tracking-tighter max-w-xl" data-cursor="VISION">
                Design that makes <br /> 
                <span className="text-brutal-cyan">you feel something.</span>
             </h2>
          </div>
          
          <div className="space-y-8 md:space-y-10 max-w-2xl">
            <div className="border-l-[8px] md:border-l-[12px] border-black pl-4 md:pl-8 relative">
               <p className="text-sm md:text-lg font-bold leading-relaxed text-black italic">
                  I'm Kamran Ali — a creative Graphic Designer, Artist, and Video Editor with over 4 years of experience delivering high-impact visual solutions. My approach blends bold brutalist aesthetics with strategic clarity, ensuring that every design doesn't just look good, but communicates a powerful message. 
                  <br /><br />
                  I specialize in crafting unique brand identities, high-velocity motion graphics, and engaging social media content. My focus remains constant: creating visuals that capture attention, command authority, and leave a lasting impression in a crowded digital landscape.
               </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
);


const Services = () => (
  <section id="services" className="py-32 md:py-48 bg-white border-y-[6px] border-black overflow-hidden relative">
    {/* Background Decorative elements */}
    <div className="absolute top-20 right-[-10%] text-[20vw] font-black italic text-black/[0.03] pointer-events-none select-none uppercase leading-none">
      SERVICES
    </div>
    
    <div className="container mx-auto px-4 md:px-6 relative z-10">
       <div className="flex flex-col lg:flex-row justify-between items-start mb-16 md:mb-24 gap-8 md:gap-12">
          <div className="max-w-2xl">
             <div className="flex items-center gap-4 mb-6 md:mb-8">
                <div className="w-12 md:w-16 h-[3px] md:h-[4px] bg-black" />
                <p className="text-xs md:text-sm font-black uppercase tracking-[.5em] text-brutal-cyan">WHAT WE DO</p>
             </div>
             <h2 className="text-6xl md:text-8xl lg:text-9xl font-black italic uppercase leading-[0.75] tracking-tighter">
                SERVICES
             </h2>
          </div>
          <div className="lg:max-w-md pt-4 md:pt-8">
             <p className="text-lg md:text-xl font-bold tracking-tight leading-tight text-black border-l-8 border-black pl-6 italic">
                From high-velocity motion graphics to comprehensive brand identities, we architect visual systems that demand attention.
             </p>
          </div>
       </div>

        <div className="space-y-20 md:space-y-32">
           {/* Design Services Category */}
           <div className="space-y-12 md:space-y-16">
              <div className="flex flex-col md:flex-row md:items-end justify-between border-b-6 md:border-b-8 border-black pb-8 md:pb-10 gap-6">
                 <div>
                    <h3 className="text-3xl md:text-5xl lg:text-6xl font-black italic uppercase tracking-tighter text-black" data-cursor="CREATE">Design Services</h3>
                    <p className="text-base md:text-lg font-bold mt-2 max-w-xl opacity-70">Creating visual legacies through precision design and bold aesthetic choices.</p>
                 </div>
                 <p className="hidden md:block text-xs font-black uppercase tracking-[0.4em] text-black/40 bg-black/5 px-4 py-2 border-2 border-black/10">Creative Identity & Print</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                 {[
                    { 
                      title: "Logo Design", 
                      desc: "Crafting iconic symbols that define your brand's core essence. Standard-setting vector marks designed for eternity.", 
                      icon: <PenTool size={32} strokeWidth={3} />,
                      color: "bg-brutal-lime" 
                    },
                    { 
                      title: "Brand Identity", 
                      desc: "Complete visual ecosystem design: color theory, typography systems, and brand guidelines that ensure total market dominance.", 
                      icon: <Palette size={32} strokeWidth={3} />,
                      color: "bg-yellow-300" 
                    },
                    { 
                      title: "Social Media Design", 
                      desc: "High-impact social assets designed to stop the scroll. Strategic visuals for Instagram, Facebook, and LinkedIn growth.", 
                      icon: <Share2 size={32} strokeWidth={3} />,
                      color: "bg-orange-300" 
                    },
                    { 
                      title: "Banner & Covers", 
                      desc: "Commanding digital real estate with professional header designs for websites, YouTube, and corporate social profiles.", 
                      icon: <Layout size={32} strokeWidth={3} />,
                      color: "bg-white" 
                    },
                    { 
                      title: "Poster & Flyer", 
                      desc: "Merging brutalist energy with clear communication for events, product launches, and high-velocity physical marketing.", 
                      icon: <ImageIcon size={32} strokeWidth={3} />,
                      color: "bg-pink-300" 
                    },
                    { 
                      title: "Business Card", 
                      desc: "Tactile brand experiences compressed into pocket-sized powerhouses. Modern, clean, and impossible to throw away.", 
                      icon: <CreditCard size={32} strokeWidth={3} />,
                      color: "bg-brutal-cyan" 
                    },
                    { 
                      title: "Print & Brochure", 
                      desc: "Editorial-grade multi-page layouts and marketing collateral. Tangible design that tells a deep and compelling story.", 
                      icon: <BookOpen size={32} strokeWidth={3} />,
                      color: "bg-yellow-200" 
                    },
                    { 
                      title: "Apparel Design", 
                      desc: "Trend-driven graphics for T-shirts and streetwear. Wearable art that builds community and brand loyalty.", 
                      icon: <Tag size={32} strokeWidth={3} />,
                      color: "bg-orange-200" 
                    },
                    { 
                      title: "Packaging Design", 
                      desc: "Transforming products into premium experiences. Unboxing-optimized structural and visual packaging architecture.", 
                      icon: <Box size={32} strokeWidth={3} />,
                      color: "bg-white" 
                    }
                 ].map((service, i) => (
                    <motion.div 
                       key={i}
                       initial={{ opacity: 0, y: 30 }}
                       whileInView={{ opacity: 1, y: 0 }}
                       viewport={{ once: true }}
                       transition={{ delay: i * 0.1 }}
                       whileHover={{ y: -10, x: 5 }}
                       data-cursor="OFFER"
                       className={cn(
                        "group border-[5px] border-black p-8 flex flex-col items-start text-left shadow-[12px_12px_0_0_black] hover:shadow-none transition-all duration-400 min-h-[280px] relative overflow-hidden",
                        service.color
                       )}
                    >
                       <div className="mb-6 p-4 bg-black text-white inline-block -rotate-3 group-hover:rotate-6 transition-transform duration-500 border-2 border-white/20">
                          {service.icon}
                       </div>
                       <h4 className="text-2xl font-black uppercase italic leading-none mb-4 group-hover:tracking-tighter transition-all">{service.title}</h4>
                       <p className="text-sm font-bold leading-snug text-black/80">
                         {service.desc}
                       </p>
                    </motion.div>
                 ))}
              </div>
           </div>

           {/* Digital Services Category */}
           <div className="space-y-12 md:space-y-16">
              <div className="flex flex-col md:flex-row md:items-end justify-between border-b-6 md:border-b-8 border-black pb-8 md:pb-10 gap-6">
                 <div>
                    <h3 className="text-3xl md:text-5xl lg:text-6xl font-black italic uppercase tracking-tighter text-black" data-cursor="MOTION">Digital & Content</h3>
                    <p className="text-base md:text-lg font-bold mt-2 max-w-xl opacity-70">Mastering the sequence. Delivering motion that captures rhythm and fuels engagement.</p>
                 </div>
                 <p className="hidden md:block text-xs font-black uppercase tracking-[0.4em] text-black/40 bg-black/5 px-4 py-2 border-2 border-black/10">Visual Storytelling & Motion</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                 {[
                    { 
                      title: "Video Editing", 
                      desc: "Cinematic rhythm meets precision cutting. Professional color grading and sound design for high-end production value.", 
                      icon: <Video size={32} strokeWidth={3} />,
                      color: "bg-brutal-cyan" 
                    },
                    { 
                      title: "YouTube Growth", 
                      desc: "Retention-optimized editing that keeps viewers watching. Smart pacing, call-to-actions, and dynamic storytelling hooks.", 
                      icon: <Youtube size={32} strokeWidth={3} />,
                      color: "bg-purple-300" 
                    },
                    { 
                      title: "Motion Graphics", 
                      desc: "Complex data and concepts simplified through fluid animation. kinetic typography and abstract visual sequences.", 
                      icon: <Zap size={32} strokeWidth={3} />,
                      color: "bg-indigo-300" 
                    },
                    { 
                      title: "Reels & Shorts", 
                      desc: "High-velocity vertical content engineered for the algorithm. Subtitles, transition effects, and viral-ready loops.", 
                      icon: <Smartphone size={32} strokeWidth={3} />,
                      color: "bg-white" 
                    },
                    { 
                      title: "Clickrate Thumbnails", 
                      desc: "Visual psychological triggers in a single frame. High-contrast, bold-type thumbnails that demand the click.", 
                      icon: <Monitor size={32} strokeWidth={3} />,
                      color: "bg-rose-300" 
                    },
                    { 
                      title: "Ad Creative", 
                      desc: "Conversion-focused visuals for Meta, Google, and TikTok ads. Blending creative flair with hard-data performance.", 
                      icon: <Target size={32} strokeWidth={3} />,
                      color: "bg-brutal-lime" 
                    }
                 ].map((service, i) => (
                    <motion.div 
                       key={i}
                       initial={{ opacity: 0, scale: 0.95 }}
                       whileInView={{ opacity: 1, scale: 1 }}
                       viewport={{ once: true }}
                       transition={{ delay: i * 0.1 }}
                       whileHover={{ y: -10, rotate: i % 2 === 0 ? -1 : 1 }}
                       data-cursor="VIEW"
                       className={cn(
                        "group border-[5px] border-black p-8 flex flex-col items-start text-left shadow-[12px_12px_0_0_black] hover:shadow-none transition-all duration-400 min-h-[280px] relative overflow-hidden",
                        service.color
                       )}
                    >
                       <div className="mb-6 p-4 bg-black text-white inline-block -rotate-3 group-hover:rotate-6 transition-transform duration-500 border-2 border-white/20">
                          {service.icon}
                       </div>
                       <h4 className="text-2xl font-black uppercase italic leading-none mb-4 group-hover:tracking-tighter transition-all">{service.title}</h4>
                       <p className="text-sm font-bold leading-snug text-black/80">
                         {service.desc}
                       </p>
                    </motion.div>
                 ))}
              </div>
           </div>
        </div>

        {/* CTA Footer */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-32 p-10 md:p-16 border-8 border-black flex flex-col lg:flex-row items-center justify-between gap-12 bg-white relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-brutal-lime/5 -z-10 pointer-events-none" />
          <div className="max-w-xl text-center lg:text-left">
             <h4 className="text-4xl md:text-5xl font-black italic uppercase leading-none mb-4">Ready to start?</h4>
             <p className="text-lg font-bold opacity-60 leading-tight">Let's build something unforgettable together. Drop a message below.</p>
          </div>
          <motion.a 
             href="#contact" 
             whileHover={{ scale: 1.05, rotate: -2 }}
             whileTap={{ scale: 0.95 }}
             className="px-8 md:px-14 py-4 md:py-6 bg-black text-white font-black italic uppercase text-base md:text-lg tracking-[.2em] shadow-[8px_8px_0_0_#d2ff00] md:shadow-[10px_10px_0_0_#d2ff00] hover:shadow-none hover:translate-x-2 hover:translate-y-2 transition-all flex items-center justify-center md:justify-start gap-4 md:gap-6 shrink-0 whitespace-nowrap"
          >
             MESSAGE ME <ArrowRight size={24} />
          </motion.a>
        </motion.div>
    </div>
  </section>
);

const ContactSection = () => {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [errorStatus, setErrorStatus] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit: handleFormSubmit,
    reset,
    formState: { errors }
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      design_service: "",
      digital_service: "",
    }
  });

  const onSubmit = async (data: ContactFormData) => {
    setIsSubmitting(true);
    setErrorStatus(null);
    
    try {
      // 1. SAVE TO DATABASE (Master Backup)
      await addDoc(collection(db, 'inquiries'), {
        ...data,
        createdAt: serverTimestamp(),
      });

      // 2. SEND TO EMAIL (FormSubmit.co)
      // Destination verified: nizkami121@gmail.com
      const formBody = {
        ...data,
        _subject: `New Inquiry from ${data.name} (Brutal Portfolio)`,
        _template: 'table',
        _captcha: 'false',
        _honey: '' // Anti-spam
      };

      const response = await fetch("https://formsubmit.co/ajax/nizkami121@gmail.com", {
        method: "POST",
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(formBody)
      });

      const responseData = await response.json();

      if (!response.ok) {
        console.error("FormSubmit Error:", responseData);
        if (responseData.message?.includes("activation")) {
          setErrorStatus("CRITICAL: Your FormSubmit account needs activation. Check nizkami121@gmail.com for a confirmation email from FormSubmit and click the link.");
          return;
        }
        throw new Error(responseData.message || "Email service failed");
      }

      // Success
      setSubmitted(true);
      reset();

      // Fire celebratory confetti if available
      try {
        if (typeof confetti === 'function') {
          confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#d2ff00', '#00f0ff', '#000000']
          });
        }
      } catch (confettiError) {
        console.warn("Celebratory confetti failed to fire:", confettiError);
      }
    } catch (error) {
      console.error("Submission Error:", error);
      setErrorStatus("Connection error. However, your message was saved to our records.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-32 bg-white relative overflow-hidden">
      {/* Background Accents */}
      <div className="absolute top-0 right-0 w-1/3 h-full bg-brutal-bg border-l-2 border-black/5 -z-0" />
      
      <div className="container mx-auto px-6 relative z-10">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-12 gap-16 lg:gap-24">
            
            {/* Left Column: Direct Hook */}
            <div className="lg:col-span-5 flex flex-col pt-4">
              <div className="inline-flex items-center gap-3 bg-black text-white px-4 py-1.5 mb-8 w-fit">
                <span className="w-2 h-2 bg-brutal-lime rounded-full animate-pulse" />
                <p className="text-[10px] font-black uppercase tracking-[0.3em]">CONNECT DIRECTLY</p>
              </div>
              
              <h2 className="text-4xl md:text-6xl font-black italic uppercase leading-[0.9] tracking-tighter mb-8">
                Let's build <br />
                <span className="text-brutal-cyan">something</span> <br />
                great.
              </h2>
              
              <div className="space-y-6 mb-12">
                <p className="text-lg font-bold leading-relaxed text-black italic">
                  I'm Kamran Ali — a creative Graphic Designer, Artist & Video Editor open to freelance projects, brand campaigns, and long-term creative collaborations.
                </p>
                <p className="text-sm font-black uppercase tracking-widest text-black/40">
                  Got a vision? Drop me a message and let's turn it into something unforgettable.
                </p>
              </div>
              
              <div className="space-y-6">
                {[
                  { label: "DIRECT MAIL", value: "nizkami121@gmail.com", icon: <Mail size={18} /> },
                  { label: "WHATSAPP", value: "+92 343 3949093", icon: <MessageCircle size={18} /> }
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-5 group cursor-default">
                    <div className="w-12 h-12 border-2 border-black flex items-center justify-center bg-white group-hover:bg-brutal-cyan transition-colors">
                      {item.icon}
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase tracking-widest text-black/40">{item.label}</p>
                      <p className="text-lg font-black uppercase italic">{item.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Inquiry Form */}
            <div className="lg:col-span-7">
              <div className="bg-brutal-bg border-4 border-black p-8 md:p-14 relative shadow-[12px_12px_0_0_#000] min-h-[600px] flex flex-col justify-center">
                <AnimatePresence mode="wait">
                  {submitted ? (
                    <motion.div 
                      key="success"
                      initial={{ opacity: 0, scale: 0.9, rotate: -3 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="text-center space-y-8 py-16 bg-white border-4 border-black shadow-[10px_10px_0_0_#d2ff00]"
                    >
                      <div className="w-24 h-24 bg-brutal-lime border-4 border-black mx-auto flex items-center justify-center -rotate-12">
                        <Check size={48} strokeWidth={4} />
                      </div>
                      <div>
                        <h3 className="text-5xl font-black uppercase italic tracking-tighter mb-2">THANK YOU!</h3>
                        <p className="text-xl font-bold opacity-70 px-8">Your message has been received.</p>
                        <p className="text-sm font-bold opacity-50 px-8 mt-4">Note: If you don't see it in your inbox, please check your <span className="text-brutal-cyan font-black">SPAM</span> folder.</p>
                      </div>
                      <button 
                        onClick={() => setSubmitted(false)}
                        className="py-4 px-10 bg-black text-white font-black uppercase italic hover:bg-brutal-cyan hover:text-black transition-all shadow-[6px_6px_0_0_#000] active:translate-x-1 active:translate-y-1"
                      >
                        SEND ANOTHER
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <div className="mb-10">
                        <h3 className="text-3xl font-black italic uppercase tracking-tight">START A CONVERSATION</h3>
                        <div className="w-16 h-1 bg-black mt-2" />
                      </div>

                      <form onSubmit={handleFormSubmit(onSubmit)} className="space-y-6">
                        {errorStatus && (
                          <div className="bg-red-500 text-white p-4 border-2 border-black font-bold text-sm shadow-[4px_4px_0_0_black] animate-bounce">
                            {errorStatus}
                          </div>
                        )}
                        <div className="grid md:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Full Name</label>
                            <input 
                              type="text" 
                              {...register("name")}
                              placeholder="e.g. KAMRAN ALI"
                              className={cn(
                                "w-full bg-white border-2 border-black p-4 font-bold text-sm outline-none focus:bg-brutal-cyan focus:text-white transition-all shadow-[4px_4px_0_0_black]",
                                errors.name && "border-red-500 shadow-[4px_4px_0_0_red]"
                              )}
                            />
                            {errors.name && <p className="text-[10px] text-red-500 font-bold uppercase">{errors.name.message}</p>}
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Email Address</label>
                            <input 
                              type="email" 
                              {...register("email")}
                              placeholder="e.g. kamran@example.com"
                              className={cn(
                                "w-full bg-white border-2 border-black p-4 font-bold text-sm outline-none focus:bg-brutal-cyan focus:text-white transition-all shadow-[4px_4px_0_0_black]",
                                errors.email && "border-red-500 shadow-[4px_4px_0_0_red]"
                              )}
                            />
                            {errors.email && <p className="text-[10px] text-red-500 font-bold uppercase">{errors.email.message}</p>}
                          </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Contact No. (Optional)</label>
                            <input 
                              type="text" 
                              {...register("phone")}
                              placeholder="+92 3XX XXXXXXX"
                              className="w-full bg-white border-2 border-black p-4 font-bold text-sm outline-none focus:bg-brutal-cyan focus:text-white transition-all shadow-[4px_4px_0_0_black]"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest opacity-60">City (Optional)</label>
                            <input 
                              type="text" 
                              {...register("city")}
                              placeholder="Your City"
                              className="w-full bg-white border-2 border-black p-4 font-bold text-sm outline-none focus:bg-brutal-cyan focus:text-white transition-all shadow-[4px_4px_0_0_black]"
                            />
                          </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Design Services</label>
                            <select 
                              {...register("design_service")}
                              className="w-full bg-white border-2 border-black p-4 font-bold text-sm outline-none focus:bg-brutal-lime transition-all cursor-pointer shadow-[4px_4px_0_0_black]"
                            >
                              <option value="">None / Select Design Service</option>
                              <option>Logo Design</option>
                              <option>Brand Identity Design</option>
                              <option>Social Media Post Design</option>
                              <option>Banner / Cover Design</option>
                              <option>Poster / Flyer Design</option>
                              <option>Business Card Design</option>
                              <option>Brochure / Print Design</option>
                              <option>T-Shirt Design</option>
                              <option>Packaging Design</option>
                            </select>
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Digital / Content Services</label>
                            <select 
                              {...register("digital_service")}
                              className="w-full bg-white border-2 border-black p-4 font-bold text-sm outline-none focus:bg-brutal-lime transition-all cursor-pointer shadow-[4px_4px_0_0_black]"
                            >
                              <option value="">None / Select Content Service</option>
                              <option>Video Editing</option>
                              <option>YouTube Video Editing</option>
                              <option>Motion Graphics</option>
                              <option>Reels / Shorts Editing</option>
                              <option>Thumbnail Design</option>
                              <option>Ad Creative Design</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Project Details</label>
                          <textarea 
                            {...register("message")}
                            rows={4}
                            placeholder="Describe your vision and timeline..."
                            className={cn(
                              "w-full bg-white border-2 border-black p-4 font-bold text-sm outline-none focus:bg-black focus:text-white transition-all resize-none shadow-[4px_4px_0_0_black]",
                              errors.message && "border-red-500 shadow-[4px_4px_0_0_red]"
                            )}
                          />
                          {errors.message && <p className="text-[10px] text-red-500 font-bold uppercase">{errors.message.message}</p>}
                        </div>

                        {errorStatus && (
                          <div className="bg-red-100 border-2 border-black p-3 text-xs font-black uppercase text-red-600">
                             ERROR: {errorStatus}
                          </div>
                        )}

                        <button 
                          type="submit"
                          disabled={isSubmitting}
                          className="w-full py-5 bg-black text-white font-black italic uppercase text-xl hover:bg-brutal-lime hover:text-black transition-all flex items-center justify-center gap-4 group shadow-[8px_8px_0_0_#d2ff00] hover:shadow-none hover:translate-x-1 hover:translate-y-1 disabled:opacity-50"
                        >
                          {isSubmitting ? "SENDING..." : "SEND INQUIRY"} <ArrowRight className="group-hover:translate-x-2 transition-transform" />
                        </button>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const Footer = () => (
  <footer className="bg-black border-t-[4px] md:border-t-[6px] border-black relative overflow-hidden min-h-screen md:min-h-[80vh] flex flex-col justify-between p-6 md:p-16 text-white">
    {/* Interactive Background Elements */}
    <div className="absolute inset-0 overflow-hidden opacity-20 pointer-events-none">
      <motion.div 
        animate={{ 
          x: [0, 100, 0],
          y: [0, -50, 0],
          rotate: 360
        }}
        transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
        className="absolute top-1/4 left-1/4 w-64 h-64 border-2 border-brutal-cyan rounded-full hidden md:block"
      />
      <motion.div 
        animate={{ 
          x: [0, -100, 0],
          y: [0, 50, 0],
          rotate: -360
        }}
        transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
        className="absolute bottom-1/4 right-1/4 w-96 h-96 border-2 border-brutal-lime rounded-full hidden md:block"
      />
      
      {/* Background Marquee Text */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200vw] rotate-[-5deg] opacity-10 select-none">
        <motion.div 
          animate={{ x: [0, -1000] }}
          transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
          className="flex whitespace-nowrap text-[15vh] font-black italic uppercase tracking-tighter"
        >
          {[...Array(10)].map((_, i) => (
             <span key={i} className="px-20">KAMRAN NIZAMANI • DESIGN ARCHIVE • VISUAL IDENTITY • </span>
          ))}
        </motion.div>
      </div>
    </div>

    {/* Top Row: Logo */}
    <div className="flex justify-between items-start z-10 w-full relative">
      <Logo size="sm" className="invert" />
      <div className="flex items-center gap-4">
      </div>
    </div>

    {/* Middle Section: Navigation and Main Statement */}
    <div className="flex-1 flex flex-col items-center justify-center relative w-full py-10 z-10">
      {/* Side Links - Desktop Only Absolute Positioning */}
      <div className="hidden lg:flex absolute left-0 top-1/2 -translate-y-1/2 flex-col gap-4 items-start">
        <div className="flex flex-col gap-1">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 mb-2">QUICK LINKS</p>
          {['HOME', 'ABOUT', 'SERVICES', 'PORTFOLIO', 'CONTACT'].map(link => (
            <motion.a 
              key={link}
              whileHover={{ x: 10, color: '#3efa64' }}
              href={link === 'HOME' ? '#' : `#${link.toLowerCase()}`} 
              className="text-2xl xl:text-3xl font-black italic uppercase leading-none tracking-tighter transition-colors text-white"
            >
              {link}
            </motion.a>
          ))}
        </div>
      </div>

      <div className="hidden lg:flex absolute right-0 top-1/2 -translate-y-1/2 flex-col gap-4 items-end text-right">
        <div className="flex flex-col gap-1 items-end">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 mb-2">Social Network</p>
          {[
            { label: 'INSTAGRAM', url: 'https://www.instagram.com/kami_niz?igsh=Y3FyMjYya3FrNG84' },
            { label: 'BEHANCE', url: 'https://www.behance.net/kameannizamani' },
            { label: 'FACEBOOK', url: 'https://web.facebook.com/kamran.buzrig.52' },
            { label: 'LINKEDIN', url: 'https://www.linkedin.com/in/kamran-ali-548302406/?skipRedirect=true' }
          ].map(social => (
            <motion.a 
              key={social.label}
              whileHover={{ x: -10, color: '#3efa64' }}
              href={social.url}
              target="_blank"
              data-cursor="SOCIAL"
              rel="noopener noreferrer"
              className="text-2xl xl:text-3xl font-black italic uppercase leading-tight tracking-tighter transition-colors text-white"
            >
              {social.label}
            </motion.a>
          ))}
        </div>
      </div>

      {/* Main Center Statement */}
      <div className="flex flex-col items-center text-center relative group py-10 md:py-20 lg:py-0">
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8 }}
          className="flex flex-col items-center w-full px-4"
        >
          <h2 className="text-[18vw] sm:text-[16vw] lg:text-[15vw] font-black italic uppercase leading-[0.7] tracking-tighter text-white transition-all duration-500 group-hover:text-brutal-lime">
            KAMRAN
          </h2>
          <h3 className="text-[10vw] sm:text-[9vw] lg:text-[8vw] font-black italic uppercase leading-[0.8] tracking-tighter text-transparent text-outline-white transition-all duration-500 group-hover:text-white">
            NIZAMANI
          </h3>
          
          <div className="mt-6 md:mt-8 flex items-center gap-4 md:gap-6">
             <motion.div animate={{ rotate: 360 }} transition={{ duration: 4, repeat: Infinity, ease: "linear" }}>
                <Zap size={20} className="text-brutal-cyan md:w-6 md:h-6" />
             </motion.div>
             <div className="h-0.5 w-16 md:w-24 bg-white/20" />
             <motion.div animate={{ rotate: -360 }} transition={{ duration: 4, repeat: Infinity, ease: "linear" }}>
                <Zap size={20} className="text-brutal-lime md:w-6 md:h-6" />
             </motion.div>
          </div>
        </motion.div>
      </div>

      {/* Mobile Links - Visible only on small screens */}
      <div className="lg:hidden flex flex-col sm:grid sm:grid-cols-2 gap-12 sm:gap-10 mt-20 w-full relative z-20 text-white">
         <div className="space-y-4">
            <p className="text-[10px] font-black uppercase tracking-widest opacity-30">QUICK LINKS</p>
            <div className="flex flex-col gap-3 font-black italic text-xl sm:text-lg uppercase">
               <a href="#" className="hover:text-brutal-lime transition-colors">HOME</a>
               <a href="#about" className="hover:text-brutal-lime transition-colors">ABOUT</a>
               <a href="#services" className="hover:text-brutal-lime transition-colors">SERVICES</a>
               <a href="#portfolio" className="hover:text-brutal-lime transition-colors">WORK</a>
               <a href="#contact" className="hover:text-brutal-lime transition-colors">CONTACT</a>
            </div>
         </div>
          <div className="space-y-4 sm:text-right">
             <p className="text-[10px] font-black uppercase tracking-widest opacity-30">SOCIAL NETWORK</p>
             <div className="flex flex-col gap-3 font-black italic text-xl sm:text-lg uppercase">
                <motion.a whileHover={{ x: 10 }} href="https://www.instagram.com/kami_niz?igsh=Y3FyMjYya3FrNG84" target="_blank" rel="noopener noreferrer" className="hover:text-brutal-lime transition-colors">INSTAGRAM</motion.a>
                <motion.a whileHover={{ x: 10 }} href="https://www.behance.net/kameannizamani" target="_blank" rel="noopener noreferrer" className="hover:text-brutal-lime transition-colors">BEHANCE</motion.a>
                <motion.a whileHover={{ x: 10 }} href="https://web.facebook.com/kamran.buzrig.52" target="_blank" rel="noopener noreferrer" className="hover:text-brutal-lime transition-colors">FACEBOOK</motion.a>
                <motion.a whileHover={{ x: 10 }} href="https://www.linkedin.com/in/kamran-ali-548302406/?skipRedirect=true" target="_blank" rel="noopener noreferrer" className="hover:text-brutal-lime transition-colors">LINKEDIN</motion.a>
             </div>
          </div>
      </div>
    </div>

    {/* Bottom Metadata Row */}
    <div className="flex flex-col md:flex-row justify-between items-center md:items-end gap-10 pt-10 border-t-[1px] border-white/10 w-full relative z-10">
      <div className="flex flex-col items-center md:items-start gap-1">
        <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Connect via Secure Link</p>
        <div className="flex flex-col gap-1 items-center md:items-start">
          <a href="mailto:nizkami121@gmail.com" data-cursor="MAIL" className="text-sm md:text-lg font-black hover:text-brutal-lime transition-colors underline decoration-white/10 underline-offset-4 decoration-2">
            nizkami121@gmail.com
          </a>
          <a href="tel:+923433949093" data-cursor="CALL" className="text-sm md:text-lg font-black hover:text-brutal-lime transition-colors underline decoration-white/10 underline-offset-4 decoration-2">
            +92 343 3949093
          </a>
        </div>
      </div>

      <div className="flex flex-col items-center md:items-end gap-3 text-white/60">
         <p className="text-[10px] md:text-xs font-black uppercase tracking-[0.2em]">
            COPYRIGHT © {new Date().getFullYear()} KAMRAN DESIGN STUDIO • ALL RIGHTS RESERVED
         </p>
      </div>
    </div>

    {/* Background Watermark */}
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-[0.03]">
      <h3 className="text-[40vw] font-black italic uppercase leading-none select-none">KN</h3>
    </div>
  </footer>
);

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const appRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  // Smooth Scroll & GSAP Initialization
  useEffect(() => {
    if (isLoading) return;

    // Initialize Lenis
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    (window as any).lenis = lenis; 

    // GSAP ScrollTrigger Integration
    lenis.on('scroll', ScrollTrigger.update);
    
    const tickerHandler = (time: number) => {
      lenis.raf(time * 1000);
    };
    
    gsap.ticker.add(tickerHandler);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      // Reveal animations for headings
      const headings = gsap.utils.toArray('h2');
      if (headings.length > 0) {
        headings.forEach((heading: any) => {
          if (heading && typeof heading.getBoundingClientRect === 'function') {
            gsap.from(heading, {
              y: 60,
              opacity: 0,
              skewY: 7,
              duration: 1,
              scrollTrigger: {
                trigger: heading,
                start: "top 90%",
                toggleActions: "play none none reverse"
              }
            });
          }
        });
      }

      // Section background shifts
      const portfolioSection = document.querySelector("#portfolio");
      if (portfolioSection) {
        gsap.to(".bg-shift", {
          backgroundColor: "#000",
          color: "#fff",
          scrollTrigger: {
            trigger: portfolioSection,
            start: "top center",
            end: "bottom center",
            scrub: true
          }
        });
      }
    }, appRef);

    return () => {
      lenis.destroy();
      lenisRef.current = null;
      ctx.revert();
      gsap.ticker.remove(tickerHandler);
    };
  }, [isLoading]);

  useEffect(() => {
    if (lenisRef.current) {
      if (selectedProject) {
        lenisRef.current.stop();
      } else {
        lenisRef.current.start();
      }
    }
  }, [selectedProject]);

  useEffect(() => {
    if (progress === 100) {
      // Celebratory bursts instead of a heavy rAF loop to prevent race conditions with canvas
      const colors = ['#000000', '#facc15', '#22d3ee', '#ffffff'];
      
      const fire = (particleRatio: number, opts: any) => {
        try {
          if (typeof confetti === 'function' && typeof document !== 'undefined') {
            // Only fire if we are reasonably sure a canvas can be used
            const config = {
              ...opts,
              particleCount: Math.floor(100 * particleRatio),
              colors: colors,
              disableForced3d: true
            };
            confetti(config);
          }
        } catch (e) {
          console.debug("Confetti fire suppressed:", e);
        }
      };

      // Sequential bursts for a celebratory feel
      const timeouts: number[] = [];

      const burst = () => {
        fire(0.25, { spread: 26, startVelocity: 55, origin: { x: 0, y: 0.8 }, angle: 60 });
        fire(0.2, { spread: 60, origin: { x: 1, y: 0.8 }, angle: 120 });
        fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8, origin: { x: 0.5, y: 0.7 } });
      };

      // Follow-up bursts for a "loop" effect but with fewer calls
      for (let i = 0; i <= 5; i++) {
        timeouts.push(window.setTimeout(burst, 100 + i * 600));
      }

      return () => {
        timeouts.forEach(t => clearTimeout(t));
        try {
          if (confetti && typeof confetti.reset === 'function') {
            confetti.reset();
          }
        } catch (e) {
          // Ignore
        }
      };
    }
  }, [progress]);

  useEffect(() => {
    if (progress < 100) {
      const timeout = setTimeout(() => {
        // Even more deliberate cinematic loading
        const increment = Math.floor(Math.random() * 3) + 1;
        setProgress((prev) => Math.min(prev + increment, 100));
      }, 150);
      return () => clearTimeout(timeout);
    } else {
      // Auto-transition after complete (longer delay for celebration)
      const timeout = setTimeout(() => setIsLoading(false), 2800);
      return () => clearTimeout(timeout);
    }
  }, [progress]);

  return (
    <div className="min-h-screen overflow-x-hidden selection:bg-black selection:text-white relative font-sans">
      <div className="noise-overlay" />
      <AnimatePresence mode="wait">
        {isLoading && (
           <motion.div 
             key="preloader"
             initial={{ y: 0 }}
             exit={{ y: "-100%" }}
             transition={{ duration: 1.2, ease: [0.85, 0, 0.15, 1] }}
             className="fixed inset-0 z-[1000] bg-brutal-lime flex items-center justify-center p-6 border-b-[20px] border-black"
           >
              <div className="flex flex-col items-center gap-8">
                <motion.div
                  initial={{ rotate: -10, scale: 0.8 }}
                  animate={{ rotate: 0, scale: 1 }}
                  className="brutal-stamp bg-white relative overflow-hidden flex items-center justify-center w-[280px] h-[160px] md:w-[600px] md:h-[350px]"
                >
                   <div className="relative z-10">
                      <h1 className="text-[80px] sm:text-[120px] md:text-[240px] font-black italic text-center leading-none tracking-tighter">
                        {progress}
                      </h1>
                      {progress === 100 && (
                        <div className="absolute inset-0 flex items-center justify-center -z-10 bg-black/5 animate-pulse rounded-full" />
                      )}
                      
                      {/* Floating Stars at 100% */}
                      <AnimatePresence>
                        {progress === 100 && (
                          <>
                            {[...Array(6)].map((_, i) => (
                              <motion.div
                                key={`star-${i}`}
                                initial={{ scale: 0, x: 0, y: 0, opacity: 0 }}
                                animate={{ 
                                  scale: [0, 1.5, 1], 
                                  x: (i % 2 === 0 ? 1 : -1) * (Math.random() * 150 + 50),
                                  y: - (Math.random() * 200 + 50),
                                  opacity: [0, 1, 0],
                                  rotate: [0, 360]
                                }}
                                transition={{ duration: 1.5, delay: i * 0.1, ease: "easeOut" }}
                                className="absolute top-1/2 left-1/2"
                              >
                                <Star className="w-8 h-8 fill-black text-black" />
                              </motion.div>
                            ))}
                            {[...Array(4)].map((_, i) => (
                              <motion.div
                                key={`sparkle-${i}`}
                                initial={{ scale: 0, opacity: 0 }}
                                animate={{ 
                                  scale: [0, 2, 0], 
                                  opacity: [0, 1, 0],
                                  x: (i % 2 === 0 ? 1 : -1) * (Math.random() * 100 + 100),
                                  y: (Math.random() * 100 - 50)
                                }}
                                transition={{ duration: 1, delay: i * 0.2, repeat: Infinity }}
                                className="absolute top-1/2 left-1/2"
                              >
                                <Sparkles className="w-6 h-6 text-brutal-cyan" />
                              </motion.div>
                            ))}
                          </>
                        )}
                      </AnimatePresence>
                   </div>
                   {/* Dynamic Progress Fill Background */}
                   <motion.div 
                     className="absolute inset-0 bg-brutal-cyan origin-bottom -z-0"
                     initial={{ scaleY: 0 }}
                     animate={{ scaleY: progress / 100 }}
                     transition={{ duration: 0.1 }}
                   />
                </motion.div>
                
                <div className="w-full max-w-xs h-3 border-[4px] border-black bg-white/50 backdrop-blur-sm overflow-hidden">
                   <motion.div 
                     className="h-full bg-black"
                     initial={{ width: 0 }}
                     animate={{ width: `${progress}%` }}
                   />
                </div>
              </div>
           </motion.div>
        )}
      </AnimatePresence>
      
      {!isLoading && (
        <motion.div
          key="main-app"
          ref={appRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="pt-2 overflow-x-hidden"
        >
          <InteractiveBackground />
          <CustomCursor />
          <ScrollProgress />
          <Navbar />
          <Hero />
          
          <SectionReveal>
            <About />
          </SectionReveal>

          <div className="bg-black py-10 md:py-16 overflow-hidden border-y-4 border-black group">
            <motion.div 
              animate={{ x: [0, -1000] }}
              transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
              whileHover={{ scale: 1.05 }}
              className="flex whitespace-nowrap transition-transform"
            >
              {[...Array(10)].map((_, i) => (
                <span key={i} className="text-white text-4xl md:text-6xl font-black italic uppercase px-12 opacity-30 group-hover:opacity-100 transition-opacity cursor-default" data-cursor="SCROLL">
                  BRAND ARCHITECT • VISUAL STORYTELLER • MOTION DESIGNER •
                </span>
              ))}
            </motion.div>
          </div>

          <SectionReveal>
            <Portfolio selectedProject={selectedProject} setSelectedProject={setSelectedProject} />
          </SectionReveal>

          <SectionReveal>
            <Services />
          </SectionReveal>

          <SectionReveal>
            <ContactSection />
          </SectionReveal>
          
          <Footer />
        </motion.div>
      )}
    </div>
  );
}
