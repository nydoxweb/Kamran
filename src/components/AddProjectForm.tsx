import React, { useState } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Plus, X, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

const ADMIN_EMAIL = 'nadaliali336@gmail.com';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface ProjectData {
  title: string;
  categoryType: 'Design Services' | 'Digital / Content Services';
  service: string;
  image: string;
  description: string;
  gallery: string[];
}

const DESIGN_SERVICES = [
  "Logo Design",
  "Brand Identity Design",
  "Social Media Post Design",
  "Banner / Cover Design",
  "Poster / Flyer Design",
  "Business Card Design",
  "Brochure / Print Design",
  "T-Shirt Design",
  "Packaging Design"
];

const DIGITAL_SERVICES = [
  "Video Editing",
  "YouTube Video Editing",
  "Motion Graphics",
  "Reels / Shorts Editing",
  "Thumbnail Design",
  "Ad Creative Design"
];

const handleFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
};

export const AddProjectForm = ({ onProjectAdded }: { onProjectAdded: () => void }) => {
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [formData, setFormData] = useState<ProjectData>({
    title: '',
    categoryType: 'Design Services',
    service: DESIGN_SERVICES[0],
    image: '',
    description: '',
    gallery: [''],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === 'kamran@studio') {
      setIsAuthorized(true);
      setIsPasswordOpen(false);
      setIsOpen(true);
      setPassword('');
    } else {
      alert("UNAUTHORIZED_ACCESS: AUTH_CODE_INVALID");
    }
  };

  const resizeImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const resizingCanvas = document.createElement('canvas');
          const MAX_WIDTH = 1000; 
          const MAX_HEIGHT = 1000;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          resizingCanvas.width = width;
          resizingCanvas.height = height;
          const ctx = resizingCanvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(resizingCanvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = reject;
      };
      reader.onerror = reject;
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, type: 'featured' | 'gallery', index?: number) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64String = await resizeImage(file);
      if (type === 'featured') {
        setFormData(prev => ({ ...prev, image: base64String }));
      } else if (index !== undefined) {
        updateGalleryField(index, base64String);
      }
    } catch (err) {
      console.error("Image processing failed:", err);
      alert("System could not process image.");
    }
  };

  const addGalleryField = () => {
    setFormData(prev => ({ ...prev, gallery: [...prev.gallery, ''] }));
  };

  const removeGalleryField = (index: number) => {
    setFormData(prev => ({
      ...prev,
      gallery: prev.gallery.filter((_, i) => i !== index)
    }));
  };

  const updateGalleryField = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      gallery: prev.gallery.map((val, i) => i === index ? value : val)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isAuthorized) {
      alert("UNAUTHORIZED_ACTION: ACCESS_DENIED");
      return;
    }

    setIsSubmitting(true);
    const path = 'projects';
    try {
      const cleanedGallery = formData.gallery.filter(url => url.trim() !== '');
      
      const projectData = {
        title: formData.title,
        category: formData.service,
        categoryType: formData.categoryType,
        image: formData.image,
        description: formData.description,
        gallery: cleanedGallery,
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, path), projectData);
      
      // Force close and reset immediately
      setIsOpen(false);
      setIsPasswordOpen(false);
      
      setFormData({
        title: '',
        categoryType: 'Design Services',
        service: DESIGN_SERVICES[0],
        image: '',
        description: '',
        gallery: [''],
      });
      
      if (onProjectAdded) {
        onProjectAdded();
      }
      
      console.log("PROJECT_SYNC_COMPLETE");
      alert("Project Saved Successfully!");
    } catch (error: any) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="">
      <button 
        onClick={() => setIsPasswordOpen(true)}
        className="flex items-center gap-3 font-black uppercase text-xs border-4 border-black bg-brutal-lime px-8 py-3 hover:translate-x-[-4px] hover:translate-y-[-4px] transition-all shadow-[8px_8px_0_0_black] active:shadow-none active:translate-x-0 active:translate-y-0 h-[56px]"
      >
        <Plus size={20} /> UPLOAD PROJECT
      </button>

      <AnimatePresence>
        {/* Password Modal */}
        {isPasswordOpen && (
          <div className="fixed inset-0 z-[3000] flex items-center justify-center p-6 bg-black/90 backdrop-blur-xl">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-md bg-white border-8 border-black p-10 shadow-[20px_20px_0_0_#d2ff00]"
            >
              <h3 className="text-3xl font-black italic uppercase mb-6 flex items-center gap-3">
                <span className="w-4 h-4 bg-red-500 rounded-full animate-pulse" /> ADMIN_AUTH
              </h3>

              <form onSubmit={handlePasswordSubmit} className="space-y-6">
                <input 
                  autoFocus
                  type="password" 
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="ENTER ACCESS CODE..."
                  className="w-full bg-black text-brutal-lime border-4 border-black p-4 font-mono font-black placeholder:text-white/20 outline-none"
                />
                
                {/* Status Notice */}
                <div className="bg-brutal-lime/20 p-4 border-2 border-brutal-lime flex items-center justify-between gap-4 text-black">
                  <div>
                    <p className="text-[10px] font-black uppercase leading-tight">STUDIO_SYSTEM_VERIFIED</p>
                    <p className="text-[8px] font-mono opacity-60">READY_FOR_PROTOCOL_SYNC</p>
                  </div>
                  <CheckCircle2 size={16} className="text-brutal-lime" />
                </div>

                <div className="flex gap-4">
                  <button type="submit" className="flex-1 bg-black text-white py-4 font-black uppercase hover:bg-brutal-lime hover:text-black transition-colors">GRANT_ACCESS</button>
                  <button onClick={() => setIsPasswordOpen(false)} className="bg-red-500 text-white px-6 font-black uppercase border-4 border-black">X</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Main Upload Form */}
        {isOpen && (
          <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md overflow-y-auto">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-3xl bg-white border-4 border-black p-6 md:p-10 shadow-[15px_15px_0_0_black] relative"
            >
              <button 
                onClick={() => setIsOpen(false)}
                className="absolute top-4 right-4 w-10 h-10 bg-black text-white flex items-center justify-center hover:bg-red-500 transition-colors border-2 border-black"
              >
                <X size={24} />
              </button>

              <div className="mb-8 border-b-4 border-black pb-4 flex justify-between items-end">
                <div>
                  <h2 className="text-3xl md:text-5xl font-black italic uppercase leading-none tracking-tight">PROJECT_UPLOAD</h2>
                  <div className="flex gap-4 mt-2 font-mono text-[10px] font-bold opacity-60">
                    <span>SYSTEM_V2.1</span>
                    <span>//</span>
                    <span>PASSWORD_AUTH_ACTIVE</span>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Left Side: Text Details */}
                <div className="space-y-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider opacity-60">01. PROJECT_TITLE</label>
                    <input 
                      required
                      type="text" 
                      value={formData.title}
                      onChange={e => setFormData(d => ({ ...d, title: e.target.value }))}
                      placeholder="NAME..."
                      className="w-full border-2 border-black p-3 text-lg font-black uppercase outline-none focus:bg-brutal-lime transition-all placeholder:text-black/50"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider opacity-60">02. CATEGORY_TYPE</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button 
                        type="button"
                        onClick={() => setFormData(d => ({ ...d, categoryType: 'Design Services', service: DESIGN_SERVICES[0] }))}
                        className={cn("py-2 border-2 border-black text-xs font-black uppercase transition-all", formData.categoryType === 'Design Services' ? "bg-black text-white" : "bg-white hover:bg-brutal-cyan")}
                      >
                        Design
                      </button>
                      <button 
                        type="button"
                        onClick={() => setFormData(d => ({ ...d, categoryType: 'Digital / Content Services', service: DIGITAL_SERVICES[0] }))}
                        className={cn("py-2 border-2 border-black text-xs font-black uppercase transition-all", formData.categoryType === 'Digital / Content Services' ? "bg-black text-white" : "bg-white hover:bg-brutal-magenta")}
                      >
                        Digital
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider opacity-60">03. SPECIFIC_SERVICE</label>
                    <select 
                      value={formData.service}
                      onChange={e => setFormData(d => ({ ...d, service: e.target.value }))}
                      className="w-full border-2 border-black p-3 text-sm font-black uppercase outline-none cursor-pointer bg-white"
                    >
                      {(formData.categoryType === 'Design Services' ? DESIGN_SERVICES : DIGITAL_SERVICES).map(opt => (
                        <option key={opt} value={opt}>{opt.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider opacity-60">04. BRIEF</label>
                    <textarea 
                      required
                      rows={3}
                      value={formData.description}
                      onChange={e => setFormData(d => ({ ...d, description: e.target.value }))}
                      placeholder="DETAILS..."
                      className="w-full border-2 border-black p-3 text-sm font-bold outline-none focus:bg-black focus:text-white transition-all resize-none placeholder:text-black/50"
                    />
                  </div>
                </div>

                {/* Right Side: Media */}
                <div className="space-y-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider opacity-60">05. MASTER_VISUAL</label>
                    <div className="relative aspect-video border-4 border-black border-dashed flex flex-col items-center justify-center group overflow-hidden bg-white hover:bg-brutal-lime/20 transition-all">
                      {formData.image ? (
                        <>
                          <img src={formData.image} className="absolute inset-0 w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <span className="text-white text-[10px] font-black uppercase">REPLACE</span>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <Plus size={24} />
                          <span className="font-black uppercase text-[10px]">ATTACH_MAIN_FILE</span>
                        </div>
                      )}
                      <input 
                        type="file" 
                        accept="image/*"
                        onChange={e => handleFileChange(e, 'featured')}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider opacity-60">06. FRAGMENTS ({formData.gallery.length})</label>
                    <div className="grid grid-cols-4 gap-2 max-h-[120px] overflow-y-auto pr-1">
                      {formData.gallery.map((url, i) => (
                        <div key={i} className="relative aspect-square border-2 border-black bg-white group">
                          {url ? (
                            <>
                              <img src={url} className="absolute inset-0 w-full h-full object-cover" />
                              <button 
                                type="button"
                                onClick={() => removeGalleryField(i)}
                                className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white border border-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-20"
                              >
                                <X size={12} strokeWidth={4} />
                              </button>
                            </>
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <Plus size={16} />
                              <input 
                                type="file" 
                                accept="image/*"
                                onChange={e => handleFileChange(e, 'gallery', i)}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                      <button 
                        type="button" 
                        onClick={addGalleryField}
                        className="aspect-square border-2 border-dashed border-black flex flex-col items-center justify-center hover:bg-black hover:text-white transition-all group"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>

                  <button 
                    disabled={isSubmitting || !formData.image}
                    className="w-full py-4 bg-black text-white font-black italic uppercase text-xl hover:bg-brutal-lime hover:text-black transition-all hover:translate-x-[-4px] hover:translate-y-[-4px] shadow-[6px_6px_0_0_rgba(0,0,0,0.2)] hover:shadow-[8px_8px_0_0_black] disabled:opacity-50 disabled:translate-x-0 disabled:translate-y-0"
                  >
                    {isSubmitting ? 'UPLOADING...' : 'SAVE_PROJECT'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
