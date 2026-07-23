import React, { useState, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import { 
  BookOpen, 
  Database, 
  List, 
  PenTool, 
  Settings, 
  Plus, 
  Upload, 
  Trash2, 
  RefreshCw, 
  Save,
  FileText,
  ChevronRight,
  AlertCircle,
  Wand2,
  CheckCircle2,
  MessageSquare,
  Sparkles,
  MoreHorizontal,
  X,
  Download,
  Book,
  Printer,
  Quote,
  BookmarkPlus,
  History
} from 'lucide-react';
import { BookConfig, KnowledgeDoc, Chapter, ChatMessage, Citation, LedgerEntry } from './types';

const generateWithGemini = async (prompt: string | ChatMessage[], systemInstruction = "", retries = 3): Promise<string> => {
  const delay = (ms: number) => new Promise(res => setTimeout(res, ms));
  let attempt = 0;
  
  const contents = typeof prompt === 'string' 
    ? [{ role: 'user', parts: [{ text: prompt }] }]
    : prompt;

  while (attempt < retries) {
    try {
      const response = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          systemInstruction,
          model: 'gemini-3.6-flash'
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `HTTP error! status: ${response.status}`);
      }
      return data.text || "";
    } catch (error: any) {
      attempt++;
      if (attempt >= retries) {
        console.error("Gemini API Error after retries:", error);
        throw new Error(error.message || "Failed to connect to the AI after multiple attempts. Please try again.");
      }
      await delay(Math.pow(2, attempt) * 1000);
    }
  }
  return "";
};

export default function App() {
  const [activeTab, setActiveTab] = useState<'settings' | 'knowledge' | 'brainstorm' | 'export' | 'editor' | 'ledger'>('settings');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Book State
  const [bookConfig, setBookConfig] = useState<BookConfig>({
    title: "My Epic Novel",
    genre: "Science Fiction",
    tone: "Serious, atmospheric, and character-driven",
    targetAudience: "Adults",
    customInstructions: "Avoid clichés. Use show, don't tell. Emphasize the harshness of space."
  });

  // Knowledge Base State
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeDoc[]>([]);
  const [newDocTitle, setNewDocTitle] = useState("");
  const [newDocContent, setNewDocContent] = useState("");

  // Ledger State
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);

  // Chapter State
  const [chapters, setChapters] = useState<Chapter[]>([
    { id: 1, title: "The Awakening", summary: "", content: "" }
  ]);
  const [activeChapterId, setActiveChapterId] = useState<number>(1);

  // Derived active chapter
  const activeChapter = chapters.find(c => c.id === activeChapterId) || chapters[0];

  // Chat & Critique State
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [critiqueResult, setCritiqueResult] = useState<string | null>(null);
  const [isCritiquing, setIsCritiquing] = useState(false);
  const [explanationModal, setExplanationModal] = useState<{ open: boolean; term: string; explanation: string; contextRef: string } | null>(null);
  const [isExplainingText, setIsExplainingText] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, isGenerating]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setKnowledgeBase(prev => [...prev, { 
        id: Date.now(), 
        title: file.name, 
        content: content || "" 
      }]);
    };
    reader.readAsText(file);
  };

  const addManualDoc = () => {
    if (!newDocTitle.trim() || !newDocContent.trim()) return;
    setKnowledgeBase(prev => [...prev, {
      id: Date.now(),
      title: newDocTitle,
      content: newDocContent
    }]);
    setNewDocTitle("");
    setNewDocContent("");
  };

  const removeDoc = (id: number) => {
    setKnowledgeBase(prev => prev.filter(doc => doc.id !== id));
  };

  const addChapter = () => {
    const newId = chapters.length > 0 ? Math.max(...chapters.map(c => c.id)) + 1 : 1;
    setChapters(prev => [...prev, { 
      id: newId, 
      title: `Chapter ${newId}`, 
      summary: "", 
      content: "" 
    }]);
    setActiveChapterId(newId);
    setActiveTab('editor');
  };

  const updateChapter = (id: number, field: keyof Chapter, value: string) => {
    setChapters(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const saveProject = () => {
    const projectState = {
      bookConfig,
      knowledgeBase,
      chapters,
      chatHistory,
      ledgerEntries
    };
    const blob = new Blob([JSON.stringify(projectState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bookConfig.title.replace(/\s+/g, '_')}_SaveFile.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSuccessMsg("Project saved successfully! Check your downloads.");
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const loadProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const state = JSON.parse(event.target?.result as string);
        if (state.bookConfig) setBookConfig(state.bookConfig);
        if (state.knowledgeBase) setKnowledgeBase(state.knowledgeBase);
        if (state.chapters) setChapters(state.chapters);
        if (state.chatHistory) setChatHistory(state.chatHistory);
        if (state.ledgerEntries) setLedgerEntries(state.ledgerEntries);
        
        if (state.chapters && state.chapters.length > 0) {
          setActiveChapterId(state.chapters[0].id);
        }
        
        setSuccessMsg("Project loaded successfully!");
        setTimeout(() => setSuccessMsg(null), 3000);
      } catch (err) {
        setError("Error loading project. Ensure this is a valid SaveFile.json.");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const downloadChapterPdf = () => {
    if (!activeChapter || !activeChapter.content.trim()) {
      setError("Cannot export an empty chapter.");
      return;
    }
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setError("Pop-ups must be enabled to generate the print document.");
      return;
    }

    const footnotesHtml = (activeChapter.citations && activeChapter.citations.length > 0)
      ? `<div style="margin-top: 2.5em; padding-top: 1em; border-top: 1px solid #ccc; font-size: 9.5pt; color: #333;">
          <h3 style="font-size: 11pt; margin-bottom: 0.6em; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">Footnotes & Citations</h3>
          ${activeChapter.citations.map(c => `<p style="margin-bottom: 0.4em; text-indent: 0;"><strong style="color: #4f46e5;">${c.marker}</strong> ${c.claimOrFact ? `<em>${c.claimOrFact}</em> &mdash; ` : ''}${c.sourceOrNote}</p>`).join('')}
         </div>`
      : '';

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${activeChapter.title} - ${bookConfig.title}</title>
          <style>
            @page { margin: 1in; }
            body { font-family: 'Georgia', serif; line-height: 1.8; color: #111; padding: 20px; font-size: 12pt; }
            h1 { text-align: center; margin-bottom: 2em; font-size: 24pt; font-weight: normal; }
            p { text-indent: 2em; margin: 0 0 1em 0; text-align: justify; }
          </style>
        </head>
        <body>
          <h1>${activeChapter.title}</h1>
          ${activeChapter.content.split('\n').filter(p => p.trim()).map(p => `<p>${p}</p>`).join('')}
          ${footnotesHtml}
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const generateEpub = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const zip = new JSZip();
      zip.file("mimetype", "application/epub+zip");

      zip.folder("META-INF")?.file("container.xml", `<?xml version="1.0" encoding="UTF-8"?>
      <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles>
          <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
        </rootfiles>
      </container>`);

      let manifestItems = '';
      let spineItems = '';
      let navPoints = '';

      chapters.forEach((chap, idx) => {
        const i = idx + 1;
        manifestItems += `<item id="chap${i}" href="chapter${i}.html" media-type="application/xhtml+xml"/>\n`;
        spineItems += `<itemref idref="chap${i}"/>\n`;
        
        navPoints += `<navPoint id="navPoint-${i}" playOrder="${i}">
          <navLabel><text>${chap.title}</text></navLabel>
          <content src="chapter${i}.html"/>
        </navPoint>\n`;

        const footnotesXhtml = (chap.citations && chap.citations.length > 0)
          ? `<div style="margin-top: 2em; padding-top: 1em; border-top: 1px solid #aaa; font-size: 0.85em; color: #444;">
              <h3 style="font-size: 1em; margin-bottom: 0.5em;">Footnotes & Citations</h3>
              ${chap.citations.map(c => `<p style="margin-bottom: 0.4em;"><strong style="color: #4f46e5;">${c.marker}</strong> ${c.claimOrFact ? `<em>${c.claimOrFact}</em> &mdash; ` : ''}${c.sourceOrNote}</p>`).join('')}
             </div>`
          : '';

        const html = `<?xml version="1.0" encoding="utf-8"?>
        <!DOCTYPE html>
        <html xmlns="http://www.w3.org/1999/xhtml">
        <head><title>${chap.title}</title></head>
        <body style="font-family: serif; line-height: 1.6;">
          <h1 style="text-align:center;">${chap.title}</h1>
          ${chap.content.split('\n').filter(p => p.trim()).map(p => `<p style="text-indent: 1.5em; margin-top: 0;">${p}</p>`).join('')}
          ${footnotesXhtml}
        </body>
        </html>`;
        
        zip.folder("OEBPS")?.file(`chapter${i}.html`, html);
      });

      const opf = `<?xml version="1.0" encoding="UTF-8"?>
      <package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id">
        <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
          <dc:title>${bookConfig.title}</dc:title>
          <dc:language>en</dc:language>
        </metadata>
        <manifest>
          <item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
          ${manifestItems}
        </manifest>
        <spine toc="toc">
          ${spineItems}
        </spine>
      </package>`;
      zip.folder("OEBPS")?.file("content.opf", opf);

      const ncx = `<?xml version="1.0" encoding="UTF-8"?>
      <ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
        <head><meta name="dtb:uid" content="urn:uuid:12345"/></head>
        <docTitle><text>${bookConfig.title}</text></docTitle>
        <navMap>${navPoints}</navMap>
      </ncx>`;
      zip.folder("OEBPS")?.file("toc.ncx", ncx);

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${bookConfig.title.replace(/\s+/g, '_')}.epub`;
      a.click();
      URL.revokeObjectURL(url);
      
      setSuccessMsg("EPUB Book generated successfully!");
      setTimeout(() => setSuccessMsg(null), 3000);
      
    } catch (err: any) {
      setError(err.message || "Failed to generate EPUB.");
    } finally {
      setIsGenerating(false);
    }
  };

  const buildSystemInstruction = () => {
    return `You are an expert ghostwriter and author assistant helping to write a book.
    
    BOOK CONFIGURATION:
    Title: ${bookConfig.title}
    Genre: ${bookConfig.genre}
    Target Audience: ${bookConfig.targetAudience}
    Tone/Voice: ${bookConfig.tone}
    Additional Instructions: ${bookConfig.customInstructions}
    
    Always adhere to this configuration in your tone and style. Return only the requested text without markdown blocks unless specifically formatting headers.`;
  };

  const buildKnowledgeContext = () => {
    let context = "";
    if (knowledgeBase.length > 0) {
      context += "--- KNOWLEDGE BASE DOCUMENTS ---\n" + knowledgeBase.map(doc => `[DOCUMENT: ${doc.title}]\n${doc.content}\n`).join("\n") + "\n";
    } else {
      context += "No knowledge base documents provided.\n\n";
    }

    if (ledgerEntries.length > 0) {
      context += "--- NARRATIVE LEDGER (Permanent Story Memory & Updates) ---\n";
      context += ledgerEntries.map((entry, idx) => `[Ledger Entry ${idx + 1}]\nEvent: ${entry.description}\nImpact: ${entry.impact}\n`).join("\n") + "\n";
    }

    return context.trim();
  };

  const generateChapterSummary = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const systemInstruction = buildSystemInstruction();
      const kbContext = buildKnowledgeContext();
      
      const prompt = `Based on the following knowledge base and story context, write a detailed, beat-by-beat summary for a chapter titled "${activeChapter.title}". 
      
      KNOWLEDGE BASE:
      ${kbContext}
      
      INSTRUCTIONS:
      Write a compelling chapter summary that outlines the main events, character arcs, and conflicts that will happen in this specific chapter. 
      Keep it around 2-3 paragraphs.`;

      const summary = await generateWithGemini(prompt, systemInstruction);
      updateChapter(activeChapterId, 'summary', summary);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const generateChapterProse = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const systemInstruction = buildSystemInstruction();
      const kbContext = buildKnowledgeContext();
      
      if (!activeChapter.summary.trim()) {
        throw new Error("Please write or generate a Chapter Summary first. The AI needs a summary to guide its writing.");
      }

      const prompt = `Write the full prose for the chapter titled "${activeChapter.title}".
      
      KNOWLEDGE BASE (Use this for factual consistency, character details, worldbuilding, etc.):
      ${kbContext}
      
      CHAPTER SUMMARY (You MUST follow this summary strictly. This is the outline for what happens in this chapter):
      ${activeChapter.summary}
      
      INSTRUCTIONS:
      Write the actual book chapter now. Do not write a summary. Write descriptive, engaging prose that brings the chapter summary to life. 
      Include dialogue, internal monologues, and sensory details fitting the requested genre and tone. Write a substantial amount of text.
      
      CRITICAL REQUIREMENT:
      You must question what you say before saying it to ensure it is relevant and accurate based on the Knowledge Base.
      Whenever you make a factual claim, historical reference, or lore assertion, you MUST instantly generate an inline citation marker (e.g., [1], [2]).
      
      You must return your response as a STRICT JSON object containing both the "prose" and "citations" array.
      Format:
      {
        "prose": "The full chapter text here with inline markers like [1]... [2]...",
        "citations": [
          { "marker": "[1]", "claimOrFact": "The specific claim made", "sourceOrNote": "The knowledge base source or reasoning" }
        ]
      }
      Return ONLY valid JSON.`;

      const responseText = await generateWithGemini(prompt, systemInstruction);
      const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      
      let parsed: any = {};
      try {
        parsed = JSON.parse(cleaned);
      } catch (e) {
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (match) {
          parsed = JSON.parse(match[0]);
        } else {
          throw new Error("Could not parse JSON output from AI.");
        }
      }

      const newCitations = (parsed.citations || []).map((item: any, idx: number) => ({
        id: `fn-${Date.now()}-${idx}`,
        marker: item.marker || `[${idx + 1}]`,
        claimOrFact: item.claimOrFact || "Implied fact",
        sourceOrNote: item.sourceOrNote || "Reference note"
      }));

      setChapters(prev => prev.map(c => c.id === activeChapterId ? {
        ...c,
        content: parsed.prose || "",
        citations: newCitations
      } : c));

    } catch (err: any) {
      setError("Failed to generate chapter: " + (err.message || "Please try again."));
    } finally {
      setIsGenerating(false);
    }
  };

  const continueChapterProse = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const systemInstruction = buildSystemInstruction();
      const kbContext = buildKnowledgeContext();
      
      if (!activeChapter.content.trim()) {
        throw new Error("Start writing the chapter first before asking the AI to continue.");
      }

      const existingCitationCount = (activeChapter.citations || []).length;

      const prompt = `Continue writing the full prose for the chapter titled "${activeChapter.title}".
      
      KNOWLEDGE BASE:
      ${kbContext}
      
      CHAPTER SUMMARY (Context):
      ${activeChapter.summary}
      
      PREVIOUS TEXT:
      ${activeChapter.content}
      
      INSTRUCTIONS:
      Pick up exactly where the "PREVIOUS TEXT" left off and write the next few paragraphs. Maintain the tone and style. Do not repeat what was already said. Make the transition seamless.
      
      CRITICAL REQUIREMENT:
      You must question what you say before saying it to ensure it is relevant and accurate based on the Knowledge Base.
      Whenever you make a factual claim, historical reference, or lore assertion, you MUST instantly generate an inline citation marker starting from [${existingCitationCount + 1}].
      
      You must return your response as a STRICT JSON object containing both the "additionalProse" and "newCitations" array.
      Format:
      {
        "additionalProse": "The newly generated text continuing the story...",
        "newCitations": [
          { "marker": "[${existingCitationCount + 1}]", "claimOrFact": "The specific claim made", "sourceOrNote": "The knowledge base source or reasoning" }
        ]
      }
      Return ONLY valid JSON.`;

      const responseText = await generateWithGemini(prompt, systemInstruction);
      const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      
      let parsed: any = {};
      try {
        parsed = JSON.parse(cleaned);
      } catch (e) {
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (match) {
          parsed = JSON.parse(match[0]);
        } else {
          throw new Error("Could not parse JSON output from AI.");
        }
      }

      const newCitations = (parsed.newCitations || []).map((item: any, idx: number) => ({
        id: `fn-${Date.now()}-${idx}`,
        marker: item.marker || `[${existingCitationCount + idx + 1}]`,
        claimOrFact: item.claimOrFact || "Implied fact",
        sourceOrNote: item.sourceOrNote || "Reference note"
      }));

      setChapters(prev => prev.map(c => c.id === activeChapterId ? {
        ...c,
        content: c.content + (c.content.endsWith('\n\n') ? '' : '\n\n') + (parsed.additionalProse || ""),
        citations: [...(c.citations || []), ...newCitations]
      } : c));

    } catch (err: any) {
      setError("Failed to continue chapter: " + (err.message || "Please try again."));
    } finally {
      setIsGenerating(false);
    }
  };

  const critiqueChapterProse = async () => {
    setIsCritiquing(true);
    setError(null);
    setCritiqueResult(null);
    try {
      const systemInstruction = buildSystemInstruction();
      const kbContext = buildKnowledgeContext();
      
      const prompt = `Act as an expert developmental editor. Review the following chapter draft.
      
      KNOWLEDGE BASE:
      ${kbContext}
      
      CHAPTER DRAFT:
      ${activeChapter.content}
      
      INSTRUCTIONS:
      Provide a concise critique of this draft. Highlight strengths, point out inconsistencies with the Knowledge Base (if any), and suggest areas for improvement regarding pacing, dialogue, description, and adherence to the chapter summary/outline.`;

      const critique = await generateWithGemini(prompt, systemInstruction);
      setCritiqueResult(critique);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsCritiquing(false);
    }
  };

  const handleExplainSelection = async () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = activeChapter.content.substring(start, end).trim();

    if (!text) {
      setError("Please highlight/select text in the manuscript draft first before asking for AI explanation.");
      return;
    }

    setIsExplainingText(true);
    setError(null);

    try {
      const systemInstruction = buildSystemInstruction();
      const kbContext = buildKnowledgeContext();

      const prompt = `The writer has highlighted the following text or term from their manuscript draft and wants an instant definition, context clarification, and background understanding of what this means in relation to the story, Knowledge Base, and Narrative Ledger.

      HIGHLIGHTED TEXT / TERM:
      "${text}"

      FULL CHAPTER CONTEXT:
      ${activeChapter.content}

      KNOWLEDGE BASE & NARRATIVE LEDGER:
      ${kbContext}

      INSTRUCTIONS:
      Provide a precise definition and a brief, insightful understanding of what this term, concept, or event means, referencing the Knowledge Base, Narrative Ledger, and book settings.
      Return a STRICT JSON object in this format:
      {
        "term": "${text}",
        "explanation": "Clear definition and brief understanding of the term/concept",
        "contextReference": "How this ties into the Knowledge Base, Ledger, or character/world arcs"
      }
      Return ONLY valid JSON without markdown blocks or conversational text.`;

      const responseText = await generateWithGemini(prompt, systemInstruction);
      const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      
      let parsed: any = {};
      try {
        parsed = JSON.parse(cleaned);
      } catch (e) {
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (match) {
          parsed = JSON.parse(match[0]);
        } else {
          throw new Error("Could not parse JSON output from AI.");
        }
      }

      setExplanationModal({
        open: true,
        term: parsed.term || text,
        explanation: parsed.explanation || "No explanation provided.",
        contextRef: parsed.contextReference || "General context"
      });

    } catch (err: any) {
      setError("AI Explanation failed: " + (err.message || "Please try again."));
    } finally {
      setIsExplainingText(false);
    }
  };

  const extractCitationsWithAI = async () => {
    if (!activeChapter || !activeChapter.content.trim()) {
      setError("Write or generate chapter prose first before extracting citations.");
      return;
    }

    setIsGenerating(true);
    setError(null);
    try {
      const systemInstruction = buildSystemInstruction();
      const kbContext = buildKnowledgeContext();

      const prompt = `Analyze the following chapter draft for any factual claims, historical references, scientific data, lore assertions, or external facts implied by the writer.
      
      KNOWLEDGE BASE CONTEXT:
      ${kbContext}

      CHAPTER DRAFT:
      ${activeChapter.content}

      INSTRUCTIONS:
      Identify key claims, facts, or implied lore references in the text.
      Return a valid JSON array of objects with the following format:
      [
        {
          "marker": "[1]",
          "claimOrFact": "Detailed claim, fact, or assertion found in or implied by the text",
          "sourceOrNote": "Reference source, lore document, or fact explanation"
        }
      ]
      Return ONLY valid JSON array without markdown blocks or conversational text.`;

      const responseText = await generateWithGemini(prompt, systemInstruction);
      const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      
      let parsed: any[] = [];
      try {
        parsed = JSON.parse(cleaned);
      } catch (e) {
        const match = cleaned.match(/\[[\s\S]*\]/);
        if (match) {
          parsed = JSON.parse(match[0]);
        } else {
          throw new Error("Could not parse JSON output from AI.");
        }
      }

      if (Array.isArray(parsed)) {
        const existingCitations = activeChapter.citations || [];
        const startIdx = existingCitations.length;

        const newCitations: Citation[] = parsed.map((item: any, idx: number) => ({
          id: `fn-${Date.now()}-${idx}`,
          marker: item.marker || `[${startIdx + idx + 1}]`,
          claimOrFact: item.claimOrFact || "Implied fact or statement",
          sourceOrNote: item.sourceOrNote || "Reference note"
        }));

        const merged = [...existingCitations, ...newCitations];

        setChapters(prev => prev.map(c => c.id === activeChapterId ? {
          ...c,
          citations: merged
        } : c));

        setSuccessMsg(`Successfully identified and generated ${newCitations.length} citation reference notes!`);
        setTimeout(() => setSuccessMsg(null), 3500);
      } else {
        throw new Error("AI returned an invalid response format.");
      }
    } catch (err: any) {
      setError("Citation extraction failed: " + (err.message || "Please try again."));
    } finally {
      setIsGenerating(false);
    }
  };

  const extractLedgerEvents = async () => {
    if (!activeChapter || !activeChapter.content.trim()) {
      setError("Write or generate chapter prose first before extracting ledger events.");
      return;
    }

    setIsGenerating(true);
    setError(null);
    try {
      const systemInstruction = buildSystemInstruction();
      const kbContext = buildKnowledgeContext();

      const prompt = `Analyze the following chapter draft for any key narrative events, character developments, plot changes, or world state updates.
      
      KNOWLEDGE BASE & PREVIOUS LEDGER:
      ${kbContext}

      CHAPTER DRAFT:
      ${activeChapter.content}

      INSTRUCTIONS:
      Identify important narrative changes that should be recorded permanently in the AI Ledger to maintain story continuity.
      Return a valid JSON array of objects with the following format:
      [
        {
          "description": "The description of the event, realization, or state change",
          "impact": "The consequence or impact this has on the overall narrative or characters going forward"
        }
      ]
      Return ONLY valid JSON array without markdown blocks or conversational text.`;

      const responseText = await generateWithGemini(prompt, systemInstruction);
      const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      
      let parsed: any[] = [];
      try {
        parsed = JSON.parse(cleaned);
      } catch (e) {
        const match = cleaned.match(/\[[\s\S]*\]/);
        if (match) {
          parsed = JSON.parse(match[0]);
        } else {
          throw new Error("Could not parse JSON output from AI.");
        }
      }

      if (Array.isArray(parsed) && parsed.length > 0) {
        const newEntries: LedgerEntry[] = parsed.map((item: any, idx: number) => ({
          id: `ledger-${Date.now()}-${idx}`,
          timestamp: Date.now() + idx,
          description: item.description || "Narrative event",
          impact: item.impact || "Impact note"
        }));

        setLedgerEntries(prev => [...prev, ...newEntries]);
        setSuccessMsg(`Successfully extracted and synced ${newEntries.length} new events to the AI Ledger!`);
        setTimeout(() => setSuccessMsg(null), 3500);
      } else {
        setSuccessMsg("No major new narrative events found to add to the ledger.");
        setTimeout(() => setSuccessMsg(null), 3000);
      }
    } catch (err: any) {
      setError("Ledger extraction failed: " + (err.message || "Please try again."));
    } finally {
      setIsGenerating(false);
    }
  };

  const addCitation = () => {
    const currentCitations = activeChapter.citations || [];
    const nextNum = currentCitations.length + 1;
    const newCit: Citation = {
      id: `fn-${Date.now()}`,
      marker: `[${nextNum}]`,
      claimOrFact: "",
      sourceOrNote: ""
    };
    setChapters(prev => prev.map(c => c.id === activeChapterId ? {
      ...c,
      citations: [...(c.citations || []), newCit]
    } : c));
  };

  const updateCitation = (citId: string, field: keyof Citation, value: string) => {
    setChapters(prev => prev.map(c => c.id === activeChapterId ? {
      ...c,
      citations: (c.citations || []).map(cit => cit.id === citId ? { ...cit, [field]: value } : cit)
    } : c));
  };

  const removeCitation = (citId: string) => {
    setChapters(prev => prev.map(c => c.id === activeChapterId ? {
      ...c,
      citations: (c.citations || []).filter(cit => cit.id !== citId)
    } : c));
  };

  const insertMarkerInProse = (marker: string) => {
    const prose = activeChapter.content || "";
    const space = prose && !prose.endsWith(' ') ? ' ' : '';
    updateChapter(activeChapterId, 'content', prose + space + marker + ' ');
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    
    const userMsg: ChatMessage = { role: 'user', parts: [{ text: chatInput }] };
    const newHistory = [...chatHistory, userMsg];
    setChatHistory(newHistory);
    setChatInput("");
    setIsGenerating(true);

    try {
      const systemInstruction = buildSystemInstruction() + "\n\nKNOWLEDGE BASE CONTEXT:\n" + buildKnowledgeContext() + "\n\nUse the above context to answer the user's questions about their book, brainstorm ideas, or help them develop lore.";
      
      const replyText = await generateWithGemini(newHistory, systemInstruction);
      
      setChatHistory([...newHistory, { role: 'model', parts: [{ text: replyText }] }]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const wordCount = activeChapter?.content ? activeChapter.content.trim().split(/\s+/).filter(Boolean).length : 0;
  const charCount = activeChapter?.content ? activeChapter.content.length : 0;

  const renderSidebar = () => (
    <div className="w-72 bg-slate-950 text-slate-300 flex flex-col h-full border-r border-slate-800/80 shrink-0 select-none">
      <div className="p-5 border-b border-slate-900 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
          <BookOpen className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white tracking-tight">Author Studio</h1>
          <p className="text-xs text-slate-500">AI-Powered Novel Workspace</p>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-3 mb-2">Workspace</p>
          <NavItem icon={Settings} label="Book Settings" id="settings" />
          <NavItem icon={Database} label="Knowledge Base" id="knowledge" badge={knowledgeBase.length} />
          <NavItem icon={History} label="AI Narrative Ledger" id="ledger" badge={ledgerEntries.length} />
          <NavItem icon={MessageSquare} label="AI Brainstorm" id="brainstorm" />
          <NavItem icon={Download} label="Export & Save" id="export" />
        </div>

        <div className="space-y-1.5 pt-2 border-t border-slate-900/80">
          <div className="flex items-center justify-between px-3 mb-2">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Chapters</p>
            <button 
              onClick={addChapter} 
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-900 transition-colors"
              title="Add Chapter"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          
          <div className="space-y-1">
            {chapters.map((chap) => (
              <button
                key={chap.id}
                onClick={() => {
                  setActiveChapterId(chap.id);
                  setActiveTab('editor');
                }}
                className={`w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all text-sm group ${
                  activeTab === 'editor' && activeChapterId === chap.id 
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-medium shadow-md shadow-indigo-600/20' 
                    : 'hover:bg-slate-900/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileText className={`w-4 h-4 shrink-0 ${activeTab === 'editor' && activeChapterId === chap.id ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'}`} />
                <span className="truncate flex-1">{chap.title}</span>
                {chap.content && <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'editor' && activeChapterId === chap.id ? 'text-white/90' : 'text-emerald-400'}`} />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const NavItem = ({ icon: Icon, label, id, badge }: { icon: any; label: string; id: 'settings' | 'knowledge' | 'brainstorm' | 'export' | 'editor'; badge?: number }) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all text-sm ${
        activeTab === id 
          ? 'bg-slate-900 text-white font-medium border border-slate-800/80 shadow-sm' 
          : 'text-slate-400 hover:bg-slate-900/50 hover:text-slate-200'
      }`}
    >
      <div className="flex items-center gap-3">
        <Icon className={`w-4 h-4 ${activeTab === id ? 'text-indigo-400' : 'text-slate-500'}`} />
        <span>{label}</span>
      </div>
      {badge !== undefined && badge > 0 && (
        <span className="bg-slate-800 text-indigo-300 text-[11px] font-semibold px-2 py-0.5 rounded-full border border-slate-700/50">{badge}</span>
      )}
    </button>
  );

  return (
    <div className="flex h-screen w-full bg-[#f8fafc] text-slate-900 font-sans overflow-hidden">
      {renderSidebar()}
      
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-8 py-4 flex justify-between items-center shrink-0 z-10">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold capitalize flex items-center gap-2 text-slate-800 tracking-tight">
              {activeTab === 'editor' ? (
                <>
                   <span className="text-slate-400 font-normal">Writing Desk</span>
                   <ChevronRight className="w-4 h-4 text-slate-300" />
                   <span className="text-indigo-900">{activeChapter?.title}</span>
                </>
              ) : activeTab === 'knowledge' ? 'Knowledge Base' : activeTab === 'brainstorm' ? 'AI Brainstorming Partner' : activeTab === 'export' ? 'Export & Publish' : 'Book Settings'}
            </h2>
          </div>

          {isGenerating && (
            <div className="flex items-center gap-2.5 bg-indigo-50 border border-indigo-100 text-indigo-700 px-3.5 py-1.5 rounded-full text-xs font-semibold shadow-sm animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              AI is writing your story...
            </div>
          )}
        </header>

        {successMsg && (
          <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 m-6 mb-0 flex items-start justify-between shrink-0 rounded-r-xl shadow-sm border border-emerald-100/50">
            <div className="flex items-start">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 mr-3 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-emerald-900">{successMsg}</p>
              </div>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-800 font-bold px-1">×</button>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border-l-4 border-rose-500 p-4 m-6 mb-0 flex items-start justify-between shrink-0 rounded-r-xl shadow-sm border border-rose-100/50">
            <div className="flex items-start">
              <AlertCircle className="w-5 h-5 text-rose-600 mt-0.5 mr-3 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-rose-900">Error Encountered</h3>
                <p className="text-sm text-rose-700 mt-0.5">{error}</p>
              </div>
            </div>
            <button onClick={() => setError(null)} className="text-rose-600 hover:text-rose-800 font-bold px-1">×</button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-8">
          
          {activeTab === 'settings' && (
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200/80">
                <div className="flex items-center gap-3.5 mb-6">
                  <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                    <Settings className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900 tracking-tight">Global Book Configuration</h3>
                    <p className="text-sm text-slate-500">Define the core rules and style guidelines that the AI will follow.</p>
                  </div>
                </div>
                
                <div className="space-y-5 pt-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Book Title</label>
                    <input type="text" value={bookConfig.title} onChange={e => setBookConfig({...bookConfig, title: e.target.value})} className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm font-medium text-slate-800" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Genre</label>
                      <input type="text" value={bookConfig.genre} onChange={e => setBookConfig({...bookConfig, genre: e.target.value})} className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm font-medium text-slate-800" placeholder="e.g. Sci-Fi, Thriller" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Target Audience</label>
                      <input type="text" value={bookConfig.targetAudience} onChange={e => setBookConfig({...bookConfig, targetAudience: e.target.value})} className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm font-medium text-slate-800" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Tone & Voice</label>
                    <input type="text" value={bookConfig.tone} onChange={e => setBookConfig({...bookConfig, tone: e.target.value})} className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm font-medium text-slate-800" placeholder="e.g. Witty, atmospheric, dark" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Custom Instructions / Writing Rules</label>
                    <textarea rows={4} value={bookConfig.customInstructions} onChange={e => setBookConfig({...bookConfig, customInstructions: e.target.value})} className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm font-medium text-slate-800 leading-relaxed" placeholder="e.g. Avoid clichés. Show, don't tell." />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'knowledge' && (
            <div className="max-w-5xl mx-auto space-y-6">
               <div className="bg-gradient-to-r from-indigo-900 to-violet-900 text-white p-6 rounded-2xl flex items-start gap-4 shadow-xl shadow-indigo-950/10">
                  <div className="p-3 bg-white/10 rounded-xl backdrop-blur-md">
                    <Database className="w-6 h-6 text-indigo-300" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold tracking-tight">Contextual Knowledge Base</h4>
                    <p className="text-sm text-indigo-100/80 mt-1">Upload manuscripts, character bios, world-building lore, or research notes. The AI references these documents dynamically for complete consistency.</p>
                  </div>
               </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                <div className="lg:col-span-1 space-y-5">
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80">
                    <h3 className="font-bold text-slate-900 mb-4 text-sm tracking-tight">Upload Document</h3>
                    <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-slate-200 border-dashed rounded-xl cursor-pointer bg-slate-50/50 hover:bg-slate-50 hover:border-indigo-400 transition-all group">
                      <div className="flex flex-col items-center justify-center pt-5 pb-6 px-4 text-center">
                        <Upload className="w-8 h-8 text-slate-400 group-hover:text-indigo-600 mb-2 transition-colors" />
                        <p className="text-xs font-semibold text-slate-700">Click to upload file</p>
                        <p className="text-[11px] text-slate-400 mt-1">Supports .txt and .md</p>
                      </div>
                      <input type="file" accept=".txt,.md" className="hidden" onChange={handleFileUpload} />
                    </label>
                  </div>

                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80">
                    <h3 className="font-bold text-slate-900 mb-4 text-sm tracking-tight">Add Note Manually</h3>
                    <input type="text" placeholder="Title (e.g. Magic System)" value={newDocTitle} onChange={e => setNewDocTitle(e.target.value)} className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl mb-3 text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all font-medium text-slate-800" />
                    <textarea rows={4} placeholder="Paste or type notes here..." value={newDocContent} onChange={e => setNewDocContent(e.target.value)} className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl mb-4 text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all font-medium text-slate-800 leading-relaxed" />
                    <button onClick={addManualDoc} className="w-full bg-slate-900 text-white py-3 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 shadow-sm">
                      <Plus className="w-4 h-4" /> Add Note
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80 h-full flex flex-col">
                    <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-100">
                      <h3 className="font-bold text-slate-900 text-sm tracking-tight">Stored Knowledge Documents</h3>
                      <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full">{knowledgeBase.length} items</span>
                    </div>
                    
                    {knowledgeBase.length === 0 ? (
                      <div className="flex-1 flex flex-col items-center justify-center text-slate-400 py-16">
                        <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center mb-3">
                          <Database className="w-8 h-8 text-slate-300" />
                        </div>
                        <p className="text-sm font-semibold text-slate-600">No documents in knowledge base yet</p>
                        <p className="text-xs text-slate-400 mt-1 max-w-xs text-center">Add character notes or lore above to give your AI contextual background.</p>
                      </div>
                    ) : (
                      <div className="space-y-3.5 overflow-y-auto max-h-[550px] pr-1">
                        {knowledgeBase.map(doc => (
                          <div key={doc.id} className="border border-slate-200/80 rounded-2xl p-4 hover:border-indigo-300/80 transition-all group relative bg-slate-50/30 hover:bg-white">
                            <h4 className="font-bold text-slate-900 mb-1.5 pr-8 text-sm">{doc.title}</h4>
                            <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed font-normal">{doc.content}</p>
                            <button 
                              onClick={() => removeDoc(doc.id)} 
                              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl opacity-0 group-hover:opacity-100 transition-all"
                              title="Delete document"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200/80">
                <div className="flex items-center gap-3.5 mb-4">
                  <div className="p-3 bg-slate-100 text-slate-700 rounded-xl">
                    <Save className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900 tracking-tight">Project Save Files</h3>
                    <p className="text-sm text-slate-500">Safely backup your entire novel or load a previous session.</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                  <button 
                    onClick={saveProject}
                    className="flex items-center justify-center gap-2.5 py-3.5 px-5 bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-all font-semibold text-sm shadow-sm cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download Save (.json)
                  </button>
                  
                  <label className="flex items-center justify-center gap-2.5 py-3.5 px-5 bg-white border-2 border-dashed border-slate-300 text-slate-700 rounded-xl hover:border-indigo-500 hover:bg-slate-50 cursor-pointer transition-all font-semibold text-sm">
                    <Upload className="w-4 h-4 text-slate-500" />
                    <span>Load Save File</span>
                    <input type="file" accept=".json" className="hidden" onChange={loadProject} />
                  </label>
                </div>
              </div>

              <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200/80">
                <div className="flex items-center gap-3.5 mb-4">
                  <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                    <Book className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900 tracking-tight">Publish E-Book (.epub)</h3>
                    <p className="text-sm text-slate-500">Compile all finished chapters into a fully formatted EPUB ready for e-readers.</p>
                  </div>
                </div>
                
                <button 
                  onClick={generateEpub}
                  disabled={isGenerating || chapters.length === 0}
                  className="w-full mt-4 flex items-center justify-center gap-2.5 py-4 px-6 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl hover:from-indigo-500 hover:to-violet-500 transition-all font-bold text-sm shadow-lg shadow-indigo-600/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Book className="w-5 h-5" />
                  Download Complete Book (.epub)
                </button>
              </div>
            </div>
          )}

          {activeTab === 'ledger' && (
            <div className="max-w-5xl mx-auto space-y-6">
               <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white p-6 rounded-2xl flex items-start gap-4 shadow-xl shadow-slate-950/10">
                  <div className="p-3 bg-white/10 rounded-xl backdrop-blur-md">
                    <History className="w-6 h-6 text-indigo-300" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold tracking-tight">AI Narrative Ledger</h4>
                    <p className="text-sm text-slate-300 mt-1 max-w-2xl">
                      A permanent timeline of events, character arcs, and world changes. This ledger is automatically synchronized with the Knowledge Base context, ensuring the AI strictly remembers the progression of your story across chapters.
                    </p>
                  </div>
               </div>

               <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6">
                 <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm tracking-tight">Timeline Events</h3>
                      <p className="text-xs text-slate-500 mt-0.5">Track what happened and its impact.</p>
                    </div>
                    <button 
                      onClick={() => setActiveTab('editor')}
                      className="text-xs bg-indigo-50 text-indigo-700 px-4 py-2 rounded-lg hover:bg-indigo-100 font-bold flex items-center gap-2 transition-colors"
                    >
                      Go to Writing Desk <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                 </div>

                 {ledgerEntries.length === 0 ? (
                   <div className="flex flex-col items-center justify-center text-slate-400 py-16 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                     <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center mb-3 shadow-sm border border-slate-100">
                       <History className="w-8 h-8 text-slate-300" />
                     </div>
                     <p className="text-sm font-semibold text-slate-600">The narrative ledger is empty.</p>
                     <p className="text-xs text-slate-400 mt-1 max-w-md text-center">
                       Head over to your Writing Desk and click "Extract Ledger Events" to let the AI automatically identify and log major story beats from your chapter draft.
                     </p>
                   </div>
                 ) : (
                   <div className="space-y-4">
                     {ledgerEntries.map((entry, idx) => (
                       <div key={entry.id} className="flex gap-4 p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 transition-colors shadow-sm relative group">
                         <div className="flex flex-col items-center shrink-0 mt-1">
                           <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center border border-indigo-100">
                             {idx + 1}
                           </div>
                           {idx !== ledgerEntries.length - 1 && (
                             <div className="w-px h-full bg-slate-200 mt-2 mb-[-1rem]"></div>
                           )}
                         </div>
                         <div className="flex-1 space-y-2">
                           <div>
                             <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Event Description</h4>
                             <p className="text-sm text-slate-800 leading-relaxed font-medium">{entry.description}</p>
                           </div>
                           <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                             <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1.5"><Sparkles className="w-3 h-3 text-amber-500"/> Impact & Consequence</h4>
                             <p className="text-xs text-slate-600 leading-relaxed">{entry.impact}</p>
                           </div>
                         </div>
                         <button 
                           onClick={() => setLedgerEntries(prev => prev.filter(e => e.id !== entry.id))}
                           className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                           title="Delete event"
                         >
                           <Trash2 className="w-4 h-4" />
                         </button>
                       </div>
                     ))}
                   </div>
                 )}
               </div>
            </div>
          )}

          {activeTab === 'brainstorm' && (
            <div className="max-w-4xl mx-auto h-[620px] flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
              <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center gap-4 shrink-0">
                <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm tracking-tight">AI Co-Author Brainstorming Partner</h3>
                  <p className="text-xs text-slate-500">Ask questions about character arcs, plot holes, or world details.</p>
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50/20">
                {chatHistory.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 py-12">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center mb-3 text-indigo-600">
                      <Sparkles className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-bold text-slate-700">What would you like to brainstorm?</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm text-center">e.g., "Give me a compelling cliffhanger for chapter 3", "Help me name the villain's flagship."</p>
                  </div>
                ) : (
                  chatHistory.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed ${msg.role === 'user' ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-tr-sm shadow-md shadow-indigo-600/10' : 'bg-white border border-slate-200/80 text-slate-800 rounded-tl-sm shadow-sm'}`}>
                        {msg.parts[0].text.split('\n').map((line, i) => <p key={i} className={i > 0 ? 'mt-2.5' : ''}>{line}</p>)}
                      </div>
                    </div>
                  ))
                )}
                {isGenerating && activeTab === 'brainstorm' && (
                  <div className="flex justify-start">
                    <div className="max-w-[80%] rounded-2xl rounded-tl-sm px-5 py-3.5 bg-white border border-slate-200/80 text-slate-500 shadow-sm flex items-center gap-2.5 text-sm font-medium">
                      <MoreHorizontal className="w-5 h-5 animate-pulse text-indigo-600" /> Thinking...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
              
              <div className="p-4 bg-white border-t border-slate-100 shrink-0">
                <div className="flex gap-3">
                  <input 
                    type="text" 
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
                    placeholder="Message your AI co-author..."
                    className="flex-1 px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all font-medium text-slate-800"
                    disabled={isGenerating}
                  />
                  <button 
                    onClick={handleSendMessage}
                    disabled={isGenerating || !chatInput.trim()}
                    className="bg-indigo-600 text-white px-7 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-indigo-700 transition-colors disabled:opacity-50 shadow-sm shadow-indigo-600/20 cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'editor' && activeChapter && (
            <div className="max-w-6xl mx-auto flex-1 flex flex-col gap-4 min-h-[720px]">
              
              <div className="flex items-center gap-3 bg-white px-5 py-3 rounded-2xl border border-slate-200/80 shadow-sm shrink-0">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Chapter Title:</span>
                <input 
                  type="text" 
                  value={activeChapter.title} 
                  onChange={e => updateChapter(activeChapterId, 'title', e.target.value)}
                  className="flex-1 text-base font-bold px-2 py-1 border-none focus:ring-0 text-slate-900 bg-transparent"
                />
                <div className="flex items-center gap-3 text-xs text-slate-400 font-medium border-l border-slate-200 pl-4">
                  <span>{wordCount} words</span>
                  <span>•</span>
                  <span>{charCount} chars</span>
                </div>
              </div>

              <div className="flex flex-1 gap-6 min-h-0">
                <div className="w-1/3 flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
                  <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-2">
                      <List className="w-4 h-4 text-indigo-600" />
                      Outline & Beats
                    </h3>
                    <button 
                      onClick={generateChapterSummary} 
                      disabled={isGenerating}
                      className="text-xs bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg hover:bg-indigo-100 font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 shadow-sm border border-indigo-100/50 cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" /> Auto-Plan
                    </button>
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <p className="text-[11px] text-slate-500 mb-2.5">Describe what happens in this chapter or generate beats with AI.</p>
                    <textarea 
                      value={activeChapter.summary}
                      onChange={e => updateChapter(activeChapterId, 'summary', e.target.value)}
                      className="flex-1 w-full resize-none p-3.5 bg-slate-50/30 border border-slate-200/80 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all leading-relaxed font-normal text-slate-800"
                      placeholder="e.g. John enters the tavern and meets a mysterious courier..."
                    />
                  </div>
                </div>

                <div className="flex-1 flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden relative">
                  <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 flex-wrap gap-2">
                    <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-2">
                      <PenTool className="w-4 h-4 text-indigo-600" />
                      Manuscript Draft
                    </h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button 
                        onClick={extractLedgerEvents}
                        disabled={isGenerating || !activeChapter.content.trim()}
                        className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-2.5 py-1.5 rounded-lg hover:bg-indigo-100 font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                        title="Auto-extract timeline events to permanent ledger"
                      >
                        <History className="w-3.5 h-3.5 text-indigo-600" /> Sync to Ledger
                      </button>

                      <button 
                        onClick={extractCitationsWithAI}
                        disabled={isGenerating || !activeChapter.content.trim()}
                        className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-2.5 py-1.5 rounded-lg hover:bg-indigo-100 font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                        title="Auto-extract claims, facts, or references implied in the draft"
                      >
                        <Quote className="w-3.5 h-3.5 text-indigo-600" /> Extract Citations
                      </button>

                      <button 
                        onClick={handleExplainSelection}
                        disabled={isExplainingText || !activeChapter.content.trim()}
                        className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-2.5 py-1.5 rounded-lg hover:bg-indigo-100 font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                        title="Highlight text in draft and click to get AI definition & context understanding"
                      >
                        {isExplainingText ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-600" />} Explain Highlight
                      </button>

                      <button 
                        onClick={downloadChapterPdf} 
                        disabled={!activeChapter.content.trim()}
                        className="text-xs bg-white border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-50 font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                        title="Print / Save this chapter as PDF"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-500" /> PDF
                      </button>
                      
                      <button 
                        onClick={critiqueChapterProse} 
                        disabled={isCritiquing || !activeChapter.content.trim()}
                        className="text-xs bg-amber-50 text-amber-800 border border-amber-200/60 px-3 py-1.5 rounded-lg hover:bg-amber-100 font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                        title="Get AI feedback on your draft"
                      >
                        {isCritiquing ? <RefreshCw className="w-3.5 h-3.5 animate-spin"/> : <Sparkles className="w-3.5 h-3.5 text-amber-600" />} Critique
                      </button>
                      <button 
                        onClick={continueChapterProse} 
                        disabled={isGenerating || !activeChapter.content.trim()}
                        className="text-xs bg-white border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-50 font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                        title="Let AI continue writing from current text"
                      >
                        <MoreHorizontal className="w-3.5 h-3.5 text-slate-500" /> Continue
                      </button>
                      <button 
                        onClick={generateChapterProse} 
                        disabled={isGenerating || !activeChapter.summary.trim()}
                        className="text-xs bg-indigo-600 text-white px-4 py-1.5 rounded-lg hover:bg-indigo-700 font-bold flex items-center gap-1.5 transition-colors shadow-sm shadow-indigo-600/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" /> Write Chapter
                      </button>
                    </div>
                  </div>
                  
                  {critiqueResult && (
                    <div className="absolute top-16 left-6 right-6 bg-amber-50/95 backdrop-blur-md border border-amber-200 p-5 rounded-2xl shadow-2xl z-20 flex flex-col max-h-[70%] overflow-y-auto">
                      <div className="flex justify-between items-start mb-3">
                        <h4 className="font-bold text-amber-900 flex items-center gap-2 text-sm"><Sparkles className="w-4 h-4 text-amber-600"/> AI Developmental Critique</h4>
                        <button onClick={() => setCritiqueResult(null)} className="text-amber-500 hover:text-amber-800 font-bold p-1 cursor-pointer"><X className="w-4 h-4"/></button>
                      </div>
                      <div className="text-xs text-amber-950 whitespace-pre-wrap leading-relaxed font-normal">
                        {critiqueResult}
                      </div>
                    </div>
                  )}

                  {explanationModal?.open && (
                    <div className="absolute top-16 left-6 right-6 bg-white/95 backdrop-blur-md border border-indigo-200 p-6 rounded-2xl shadow-2xl z-30 flex flex-col max-h-[75%] overflow-y-auto">
                      <div className="flex justify-between items-start mb-3 pb-3 border-b border-slate-100">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">AI Definition & Context Understanding</span>
                          <h4 className="font-bold text-slate-900 text-base mt-1">"{explanationModal.term}"</h4>
                        </div>
                        <button onClick={() => setExplanationModal(null)} className="text-slate-400 hover:text-slate-700 font-bold p-1 cursor-pointer"><X className="w-5 h-5"/></button>
                      </div>
                      
                      <div className="space-y-4 text-xs text-slate-800">
                        <div>
                          <h5 className="font-bold text-slate-500 uppercase tracking-wider text-[10px] mb-1">Definition & Meaning</h5>
                          <p className="text-sm text-slate-800 leading-relaxed font-medium bg-slate-50 p-3.5 rounded-xl border border-slate-100">{explanationModal.explanation}</p>
                        </div>
                        <div>
                          <h5 className="font-bold text-slate-500 uppercase tracking-wider text-[10px] mb-1">Context & Narrative Significance</h5>
                          <p className="text-xs text-slate-600 leading-relaxed bg-indigo-50/50 p-3 rounded-xl border border-indigo-100/50">{explanationModal.contextRef}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex-1 flex flex-col bg-white overflow-y-auto min-h-0">
                    <textarea 
                      ref={textareaRef}
                      value={activeChapter.content}
                      onChange={e => updateChapter(activeChapterId, 'content', e.target.value)}
                      className="min-h-[260px] flex-1 w-full resize-y p-8 border-none focus:ring-0 text-slate-800 font-serif text-base leading-loose outline-none bg-transparent"
                      placeholder="Start writing or click 'Write Chapter' to generate prose..."
                    />

                    {/* Footnotes & Citations Section under Manuscript Draft */}
                    <div className="border-t border-slate-200/80 bg-slate-50/70 p-5 shrink-0 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <Quote className="w-4 h-4 text-indigo-600" />
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            Footnotes, Citations & Fact References
                          </h4>
                          <span className="text-[11px] font-semibold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                            {(activeChapter.citations || []).length}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={extractCitationsWithAI}
                            disabled={isGenerating || !activeChapter.content.trim()}
                            className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer shadow-sm"
                            title="Auto-analyze chapter prose and extract implied claims, facts, or lore sources"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                            Auto-Extract Citations
                          </button>
                          <button
                            onClick={addCitation}
                            className="text-xs bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                          >
                            <Plus className="w-3.5 h-3.5 text-slate-600" />
                            Add Footnote
                          </button>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-500 leading-normal">
                        Record and track citations, facts, claims, or lore references implied in the prose. Reference notes are formatted under the draft in small font and included in exports.
                      </p>

                      {(!activeChapter.citations || activeChapter.citations.length === 0) ? (
                        <div className="py-4 text-center border border-dashed border-slate-200 rounded-xl bg-white text-slate-400">
                          <p className="text-xs font-medium text-slate-500">No citations or fact references added yet for this chapter.</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Click "Auto-Extract Citations" to analyze prose with AI, or "Add Footnote" to add manually.</p>
                        </div>
                      ) : (
                        <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                          {activeChapter.citations.map((cit, idx) => (
                            <div key={cit.id || idx} className="bg-white border border-slate-200/90 rounded-xl p-3 text-xs space-y-2 shadow-sm relative group hover:border-indigo-300 transition-all">
                              <div className="flex items-center gap-2 flex-wrap">
                                <input
                                  type="text"
                                  value={cit.marker}
                                  onChange={e => updateCitation(cit.id, 'marker', e.target.value)}
                                  className="w-12 px-2 py-0.5 bg-slate-100 border border-slate-200 rounded font-bold text-slate-800 text-center text-xs focus:ring-1 focus:ring-indigo-500"
                                  title="Footnote marker (e.g. [1])"
                                />
                                <button
                                  onClick={() => insertMarkerInProse(cit.marker)}
                                  className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2 py-0.5 rounded transition-colors cursor-pointer"
                                  title="Append this marker into chapter draft"
                                >
                                  + Insert in Draft
                                </button>
                                <span className="text-[11px] font-bold text-slate-400">Footnote Reference Note #{idx + 1}</span>
                                
                                <button
                                  onClick={() => removeCitation(cit.id)}
                                  className="ml-auto p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                  title="Delete citation"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Claim / Implied Statement</label>
                                  <input
                                    type="text"
                                    value={cit.claimOrFact}
                                    onChange={e => updateCitation(cit.id, 'claimOrFact', e.target.value)}
                                    placeholder="e.g. Speed of light in vacuum is 299,792,458 m/s"
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-normal text-slate-800 focus:bg-white focus:ring-1 focus:ring-indigo-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Source / Reference Note</label>
                                  <input
                                    type="text"
                                    value={cit.sourceOrNote}
                                    onChange={e => updateCitation(cit.id, 'sourceOrNote', e.target.value)}
                                    placeholder="e.g. Knowledge Doc: Physics Lore / NASA Archive"
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-normal text-slate-800 focus:bg-white focus:ring-1 focus:ring-indigo-500"
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
