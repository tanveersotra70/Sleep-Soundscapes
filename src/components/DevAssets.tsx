import React, { useState } from 'react';
import { Moon, Sparkles, Download, Camera } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function DevAssets() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [iconUrl, setIconUrl] = useState<string | null>(null);

  const generateIcon = async () => {
    setIsGenerating(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            {
              text: 'A professional, modern app icon for a sleep tracker named DreamLog. Minimalist design featuring a stylized crescent moon and a subtle pulse line or stars. Deep indigo and violet color palette with soft glows. High quality, 3D render style, clean background.',
            },
          ],
        },
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          setIconUrl(`data:image/png;base64,${part.inlineData.data}`);
          break;
        }
      }
    } catch (error) {
      console.error("Icon Gen Error:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="mt-12 p-8 bg-white/5 rounded-[32px] border border-white/10 backdrop-blur-md">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            App Assets
          </h2>
          <p className="text-slate-400 text-sm">Generate your app icon and preview</p>
        </div>
        <button 
          onClick={generateIcon}
          disabled={isGenerating}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-2xl font-bold transition-all disabled:opacity-50 shadow-lg shadow-indigo-600/20"
        >
          {isGenerating ? 'Generating...' : (
            <>
              <Camera className="w-5 h-5" />
              Generate Icon
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Icon Preview */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-widest">App Icon</h3>
          <div className="aspect-square w-48 mx-auto bg-slate-900 rounded-[40px] border border-white/5 flex items-center justify-center overflow-hidden shadow-2xl">
            {iconUrl ? (
              <img src={iconUrl} alt="App Icon" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <Moon className="w-16 h-16 text-indigo-500/20" />
            )}
          </div>
          {iconUrl && (
            <a 
              href={iconUrl} 
              download="dreamlog-icon.png"
              className="flex items-center justify-center gap-2 text-indigo-400 hover:text-indigo-300 text-sm font-medium"
            >
              <Download className="w-4 h-4" />
              Download Icon
            </a>
          )}
        </div>

        {/* Screenshot Preview */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-widest">Marketing Preview</h3>
          <div className="aspect-[9/16] w-48 mx-auto bg-slate-900 rounded-3xl border border-white/5 overflow-hidden shadow-2xl relative">
             <div className="absolute inset-0 bg-gradient-to-b from-indigo-900/20 to-transparent" />
             <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                <div className="w-12 h-12 bg-indigo-600 rounded-xl mb-4 flex items-center justify-center shadow-lg">
                  <Moon className="w-6 h-6 text-white" />
                </div>
                <h4 className="text-lg font-bold mb-1">DreamLog</h4>
                <p className="text-[10px] text-slate-400">Master your rest with AI insights</p>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
