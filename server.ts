import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" }));

  // Shared Gemini client initialization
  const getGeminiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured in environment variables.");
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  };

  // API endpoint for Gemini generation
  app.post("/api/gemini/generate", async (req, res) => {
    try {
      const { contents, systemInstruction, model } = req.body;
      
      if (!contents) {
        return res.status(400).json({ error: "Missing required 'contents' field." });
      }

      const ai = getGeminiClient();
      const targetModel = model || "gemini-3.6-flash";

      const config: Record<string, any> = {};
      if (systemInstruction) {
        config.systemInstruction = systemInstruction;
      }

      const response = await ai.models.generateContent({
        model: targetModel,
        contents,
        ...(Object.keys(config).length > 0 ? { config } : {}),
      });

      res.json({ text: response.text || "" });
    } catch (error: any) {
      console.error("Error in /api/gemini/generate:", error);
      res.status(500).json({ error: error.message || "Failed to generate content with Gemini." });
    }
  });

  // Alias route for backward compatibility
  app.post("/api/gemini", async (req, res) => {
    try {
      const { contents, systemInstruction, model } = req.body;
      const ai = getGeminiClient();
      const targetModel = model || "gemini-3.6-flash";

      const config: Record<string, any> = {};
      if (systemInstruction) {
        config.systemInstruction = systemInstruction;
      }

      const response = await ai.models.generateContent({
        model: targetModel,
        contents,
        ...(Object.keys(config).length > 0 ? { config } : {}),
      });

      res.json({ text: response.text || "" });
    } catch (error: any) {
      console.error("Error in /api/gemini:", error);
      res.status(500).json({ error: error.message || "Failed to generate content with Gemini." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
