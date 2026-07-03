import React, { useState, useRef } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { motion, AnimatePresence } from 'motion/react';
import { UploadCloud, FileText, Briefcase, Award, ArrowUpRight, Loader2, Search, CheckCircle2, AlertCircle } from 'lucide-react';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface JobApplication {
  company: string;
  role: string;
  sector: string;
  link: string;
  fitScore: number;
  matchAnalysis: string;
}

interface AnalysisResult {
  overallProfileStrengths: string[];
  targetRoles: string[];
  highProbability: JobApplication[];
  mediumProbability: JobApplication[];
  stretchRoles: JobApplication[];
}

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadingMessages = [
    "Analyzing your resume...",
    "Extracting key skills and experiences...",
    "Searching the web for active entry-level jobs in Nigeria...",
    "Cross-referencing roles across startups, MNCs, and consulting...",
    "Calculating fit scores for your profile...",
    "Finalizing top 20+ recommendations..."
  ];

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelection = (selectedFile: File) => {
    if (
      selectedFile.type === "application/pdf" ||
      selectedFile.type === "text/plain" ||
      selectedFile.name.endsWith('.md')
    ) {
      setFile(selectedFile);
      setError(null);
    } else {
      setError("Please upload a PDF or Text file.");
    }
  };

  const fileToBase64 = (fileUrl: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(fileUrl);
      reader.onload = () => {
        const base64 = reader.result?.toString().split(',')[1];
        if (base64) resolve(base64);
        else reject(new Error("Failed to convert file to base64"));
      };
      reader.onerror = error => reject(error);
    });
  };

  const analyzeResume = async () => {
    if (!file) return;

    setLoading(true);
    setResult(null);
    setError(null);
    
    // Cycle through loading messages
    let phase = 0;
    const interval = setInterval(() => {
      phase = Math.min(phase + 1, loadingMessages.length - 1);
      setLoadingPhase(phase);
    }, 2500);

    try {
      const base64Data = await fileToBase64(file);
      
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: file.type || 'application/pdf',
              }
            },
            {
              text: `Act as a world-class AI recruiter and Job Hunting Machine. I have provided my resume. 
            Analyze it in-depth to identify the most suitable fresher or entry-level roles I should target in Nigeria. 
            Find REAL companies currently hiring across startups, scale-ups, MNCs, consulting firms, and both tech and non-tech sectors. 
            Match every job with my profile and give a fit score out of 100. 
            Create a prioritized job application list categorized into high-probability, medium-probability, and stretch roles. 
            Focus on quality and speed, returning the top 5 to 10 best live job listings.
            
            CRITICAL INSTRUCTION FOR LINKS: Hallucinated or dead URLs are absolutely forbidden. For the "link" field, you MUST provide the EXACT URL returned by the googleSearch tool for the job. Do not guess the structure of the company's careers page. If you cannot find a verified, active direct application link, you MUST fallback to providing a direct Google Search URL for the role so the user can see the results themselves, formatted like this: https://www.google.com/search?q=[Company Name]+[Role Title]+job+Nigeria
            
            IMPORTANT: You MUST return your response as a valid JSON object within a markdown codeblock. 
            The JSON object must EXACTLY match the following structure:
            {
              "overallProfileStrengths": ["Strength 1", "Strength 2", ...],
              "targetRoles": ["Role 1", "Role 2", ...],
              "highProbability": [
                {
                  "company": "Company Name",
                  "role": "Role Title",
                  "sector": "Sector",
                  "link": "https://...",
                  "fitScore": 95,
                  "matchAnalysis": "Brief explanation"
                }
              ],
              "mediumProbability": [ ... ],
              "stretchRoles": [ ... ]
            }`
            }
          ]
        },
        config: {
          systemInstruction: "You are an elite AI technical recruiter for the Nigerian job market. You must use the googleSearch tool to quickly find actual, real-world, currently active entry-level job listings in Nigeria. NEVER make up or guess URLs. If a direct working link isn't found in tool results, output a Google Search link for the job instead. Prioritize speed and exact matches over quantity. Output valid JSON in a markdown codeblock.",
          tools: [{ googleSearch: {} }]
        }
      });

      const text = response.text;
      if (text) {
        // Extract JSON from markdown code block if present
        const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        const jsonString = jsonMatch ? jsonMatch[1] : text;
        
        try {
          const parsed = JSON.parse(jsonString) as AnalysisResult;
          setResult(parsed);
        } catch (e) {
          console.error("Failed to parse JSON:", jsonString, e);
          throw new Error("Received an invalid response format from the AI.");
        }
      } else {
        throw new Error("No response generated.");
      }
    } catch (err: any) {
      console.error(err);
      let errorMessage = "An error occurred while analyzing the resume.";
      if (err instanceof Error) {
        errorMessage = err.message;
      } else if (err?.error?.message) {
        errorMessage = err.error.message;
      } else if (typeof err === 'string') {
        errorMessage = err;
      } else {
        try { errorMessage = JSON.stringify(err); } catch(e) {}
      }
      setError(errorMessage);
    } finally {
      clearInterval(interval);
      setLoading(false);
      setLoadingPhase(0);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20 font-sans text-slate-800">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2 text-blue-600 font-extrabold text-xl tracking-tight">
              <Search size={24} strokeWidth={2.5} />
              <h1>RecruitAI.ng</h1>
            </div>
            <div className="text-[0.8rem] text-slate-600 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
              Region: Lagos, Nigeria & Remote
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        <AnimatePresence mode="wait">
          {!result && !loading && (
            <motion.div 
              key="upload"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-3xl mx-auto"
            >
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-slate-800 mb-3 tracking-tight">
                  Job Hunting Machine
                </h2>
                <p className="text-sm text-slate-500 max-w-2xl mx-auto">
                  Upload your resume. We'll analyze your profile, match you with real companies currently hiring entry-level talent in Nigeria, and deliver verified application links.
                </p>
              </div>

              <div 
                className={`relative bg-white border border-dashed rounded-xl p-10 text-center transition-all duration-300 ease-in-out cursor-pointer ${
                  isDragActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50'
                }`}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={(e) => e.target.files?.[0] && handleFileSelection(e.target.files[0])}
                  className="hidden" 
                  accept=".pdf,.txt"
                />
                
                <div className="mx-auto w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-4">
                  <UploadCloud size={28} strokeWidth={2} />
                </div>
                
                <h3 className="text-[1.1rem] font-bold text-slate-800 mb-1">Drop your resume here</h3>
                <p className="text-[0.8rem] text-slate-500 mb-6">Supports PDF and Text files (Max 5MB)</p>
                
                <button className="bg-white border border-slate-200 text-slate-700 px-6 py-2 rounded-lg text-sm font-semibold hover:bg-slate-50 transition-colors shadow-sm">
                  Browse Files
                </button>
              </div>

              {file && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-6 bg-[#F1F5F9] rounded-xl border border-slate-200 p-4 flex items-center justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-white rounded-lg text-blue-600 border border-slate-100 shadow-sm">
                      <FileText size={18} />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-slate-800">{file.name}</p>
                      <p className="text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                  </div>
                  <button 
                    onClick={analyzeResume}
                    className="bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-blue-700 transition shadow-sm flex items-center gap-2"
                  >
                    Start Matching
                    <ArrowUpRight size={16} />
                  </button>
                </motion.div>
              )}

              {error && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-6 bg-[#FEE2E2] text-[#991B1B] p-4 rounded-xl border border-red-200 flex items-start gap-3"
                >
                  <AlertCircle size={20} className="shrink-0 mt-0.5" />
                  <p className="font-medium text-sm">{error}</p>
                </motion.div>
              )}
            </motion.div>
          )}

          {loading && (
            <motion.div 
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-2xl mx-auto py-20 text-center"
            >
              <div className="relative w-24 h-24 mx-auto mb-8">
                <div className="absolute inset-0 border-4 border-slate-100 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center text-blue-600">
                  <Search size={28} className="animate-pulse" />
                </div>
              </div>
              
              <AnimatePresence mode="wait">
                <motion.p
                  key={loadingPhase}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="text-lg text-slate-800 font-semibold"
                >
                  {loadingMessages[loadingPhase]}
                </motion.p>
              </AnimatePresence>
              
              <p className="mt-4 text-gray-500 font-sans">
                This process usually takes 20-30 seconds as our AI searches the live web for active opportunities.
              </p>
            </motion.div>
          )}

          {result && !loading && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full"
            >
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                
                {/* Left Sidebar - Profile & Strategy */}
                <div className="lg:col-span-1 flex flex-col gap-6">
                  <div className="bg-[#F1F5F9] rounded-xl p-5 shadow-sm border border-slate-200">
                    <h3 className="text-[0.9rem] font-bold text-slate-800 mb-1">Profile Highlights</h3>
                    <p className="text-[0.8rem] text-slate-500 mb-4 font-medium">Resume Scanned</p>
                    <div className="h-1 bg-slate-200 w-full rounded-sm mb-5">
                      <div className="h-1 bg-blue-600 w-full rounded-sm"></div>
                    </div>
                    
                    <ul className="space-y-3">
                      {result.overallProfileStrengths.map((str, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-[0.85rem] text-slate-700 leading-snug">
                          <CheckCircle2 size={16} className="text-green-500 shrink-0 mt-0.5" />
                          <span>{str}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
                    <h3 className="text-[0.9rem] font-bold text-slate-800 mb-4">Target Roles</h3>
                    <div className="flex flex-wrap gap-2">
                      {result.targetRoles.map((role, idx) => (
                        <span key={idx} className="bg-slate-100 text-slate-700 text-xs font-semibold px-2.5 py-1.5 rounded">
                          {role}
                        </span>
                      ))}
                    </div>
                  </div>
                  
                  <nav className="mt-2">
                    <div className="text-[0.75rem] font-bold text-slate-500 uppercase tracking-widest mb-3 px-2">Navigation</div>
                    <div className="flex flex-col gap-3 text-[0.9rem] font-medium px-2">
                      <div className="text-blue-600 flex items-center gap-2"><Briefcase size={16} /> Applications</div>
                      <div className="text-slate-500 hover:text-slate-800 cursor-pointer transition-colors" onClick={() => { setResult(null); setFile(null); }}>Upload New Resume</div>
                    </div>
                  </nav>
                </div>

                {/* Right Main Content - Job Matches */}
                <div className="lg:col-span-3 flex flex-col gap-6">
                  {/* Stats Row */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-white p-4 rounded-xl border border-slate-200 text-center shadow-sm">
                      <span className="block text-2xl font-bold text-slate-800">
                        {result.highProbability.length + result.mediumProbability.length + result.stretchRoles.length}
                      </span>
                      <span className="text-[0.7rem] text-slate-500 uppercase tracking-wider font-bold">Live Matches</span>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-200 text-center shadow-sm">
                      <span className="block text-2xl font-bold text-green-500">
                        {result.highProbability[0]?.fitScore || 0}%
                      </span>
                      <span className="text-[0.7rem] text-slate-500 uppercase tracking-wider font-bold">Top Match</span>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-200 text-center shadow-sm">
                      <span className="block text-2xl font-bold text-slate-800">
                        {result.highProbability.length}
                      </span>
                      <span className="text-[0.7rem] text-slate-500 uppercase tracking-wider font-bold">High Prob.</span>
                    </div>
                  </div>

                  {/* Tabs mimicking the layout */}
                  <div className="flex gap-4 border-b border-slate-200 pb-1 mt-2">
                     <div className="px-1 pb-2 text-[0.85rem] font-bold text-blue-600 border-b-2 border-blue-600 cursor-pointer">
                       All Roles
                     </div>
                     <div className="px-1 pb-2 text-[0.85rem] font-semibold text-slate-500 cursor-pointer">
                       High Probability
                     </div>
                  </div>

                  <div className="flex flex-col gap-8">
                    {/* High Probability */}
                    {result.highProbability.length > 0 && (
                      <section>
                        <h2 className="text-[1.1rem] font-bold text-slate-800 mb-3 border-none flex items-center gap-2">
                          High Probability Fits <span className="bg-slate-100 text-slate-500 text-xs px-2 py-1 rounded-full">{result.highProbability.length}</span>
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {result.highProbability.map((job, i) => (
                            <JobCard key={`high-${i}`} job={job} type="high" />
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Medium Probability */}
                    {result.mediumProbability.length > 0 && (
                      <section>
                        <h2 className="text-[1.1rem] font-bold text-slate-800 mb-3 border-none flex items-center gap-2 mt-4">
                          Medium Probability / Good Matches <span className="bg-slate-100 text-slate-500 text-xs px-2 py-1 rounded-full">{result.mediumProbability.length}</span>
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {result.mediumProbability.map((job, i) => (
                            <JobCard key={`med-${i}`} job={job} type="medium" />
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Stretch Roles */}
                    {result.stretchRoles.length > 0 && (
                      <section>
                        <h2 className="text-[1.1rem] font-bold text-slate-800 mb-3 border-none flex items-center gap-2 mt-4">
                          Stretch / Aspirational Roles <span className="bg-slate-100 text-slate-500 text-xs px-2 py-1 rounded-full">{result.stretchRoles.length}</span>
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {result.stretchRoles.map((job, i) => (
                            <JobCard key={`stretch-${i}`} job={job} type="stretch" />
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                </div>

              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

const JobCard: React.FC<{ job: JobApplication, type: 'high' | 'medium' | 'stretch' }> = ({ job, type }) => {
  const getScoreStyles = () => {
    if (type === 'high') return 'bg-[#DBEAFE] text-[#1E40AF]';
    if (type === 'medium') return 'bg-[#FEF9C3] text-[#854D0E]';
    return 'bg-[#FEE2E2] text-[#991B1B]';
  };

  const getProbTagStyles = () => {
    if (type === 'high') return 'bg-[#DCFCE7] text-[#166534]';
    if (type === 'medium') return 'bg-[#FEF9C3] text-[#854D0E]';
    return 'bg-[#FEE2E2] text-[#991B1B]';
  };

  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200 hover:border-slate-300 transition-colors shadow-sm flex flex-col h-full">
      <div className="flex justify-between items-start mb-2">
        <div>
          <p className="text-[0.75rem] font-bold text-slate-500 tracking-wider uppercase mb-0.5">{job.company}</p>
          <h4 className="text-[0.95rem] font-bold text-slate-800 leading-tight">{job.role}</h4>
        </div>
        <div className={`shrink-0 ml-3 px-2 py-0.5 rounded font-bold text-xs ${getScoreStyles()}`}>
          {job.fitScore}/100
        </div>
      </div>
      
      <div className="mb-4">
        <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${getProbTagStyles()}`}>
          {job.sector}
        </span>
      </div>

      <p className="text-[0.85rem] text-slate-600 mb-5 flex-grow leading-relaxed">
        {job.matchAnalysis}
      </p>

      <div className="mt-auto pt-4 border-t border-slate-100">
        <a 
          href={job.link}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 font-semibold text-[0.85rem] flex items-center gap-1.5 hover:text-blue-800 transition-colors"
        >
          Apply Now <ArrowUpRight size={14} className="opacity-90" />
        </a>
      </div>
    </div>
  );
}

