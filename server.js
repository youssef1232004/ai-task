// ====== Imports & Setup ======
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const multer = require('multer');
const { OpenAI } = require('openai');
const pdfParser = require('pdf-parse');

dotenv.config();

const server = express();
server.use(cors());
server.use(express.json());

// ====== OpenAI Config ======
const aiClient = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

// ====== File Upload Config ======
const memoryStorage = multer.memoryStorage();
const uploader = multer({ storage: memoryStorage });


// ===================================================
// 🧠 Chat Endpoint (multi-message conversation)
// ===================================================
server.post('/api/ai/chat', async (req, res) => {
    try {
        const { messages, systemPrompt } = req.body;

        // Prepare conversation payload
        const payload = [];

        if (systemPrompt) {
            payload.push({ role: "system", content: systemPrompt });
        }

        payload.push(...messages);

        const aiResponse = await aiClient.chat.completions.create({
            model: "gpt-4o-mini",
            messages: payload,
        });

        res.json({
            reply: aiResponse.choices[0].message.content
        });

    } catch (err) {
        console.error("Chat endpoint failed:", err);
        res.status(500).json({
            error: "Chat service is currently unavailable"
        });
    }
});


// ===================================================
// 💬 Simple Ask Endpoint (single prompt)
// ===================================================
server.post('/api/ai/ask', async (req, res) => {
    try {
        const { prompt, systemPrompt } = req.body;

        const conversation = [
            {
                role: "system",
                content: systemPrompt || "You are a smart and helpful assistant."
            },
            {
                role: "user",
                content: prompt
            }
        ];

        const aiResponse = await aiClient.chat.completions.create({
            model: "gpt-4o-mini",
            messages: conversation,
        });

        res.json({
            reply: aiResponse.choices[0].message.content
        });

    } catch (err) {
        console.error("Ask endpoint error:", err);
        res.status(500).json({
            error: "Something went wrong while processing your request"
        });
    }
});


// ===================================================
// 🖼️ Image Analysis Endpoint
// ===================================================
server.post('/api/ai/upload-image', uploader.single('file'), async (req, res) => {
    try {
        const { prompt } = req.body;
        const uploadedFile = req.file;

        if (!uploadedFile) {
            return res.status(400).json({
                error: "Image file is required"
            });
        }

        const encodedImage = uploadedFile.buffer.toString('base64');

        const aiResponse = await aiClient.chat.completions.create({
            model: "gpt-4o",
            messages: [
                {
                    role: "user",
                    content: [
                        {
                            type: "text",
                            text: prompt || "Describe this image"
                        },
                        {
                            type: "image_url",
                            image_url: {
                                url: `data:${uploadedFile.mimetype};base64,${encodedImage}`
                            }
                        }
                    ]
                }
            ]
        });

        res.json({
            reply: aiResponse.choices[0].message.content
        });

    } catch (err) {
        console.error("Image processing error:", err);
        res.status(500).json({
            error: "Failed to analyze the image"
        });
    }
});


// ===================================================
// 📄 File Upload & Analysis Endpoint
// ===================================================
server.post('/api/ai/upload-file', uploader.single('file'), async (req, res) => {
    try {
        const { prompt } = req.body;
        const uploadedFile = req.file;

        if (!uploadedFile) {
            return res.status(400).json({
                error: "No file provided"
            });
        }

        let extractedText = "";

        // Detect file type
        if (uploadedFile.mimetype === 'application/pdf') {
            const parsed = await pdfParser(uploadedFile.buffer);
            extractedText = parsed.text;
        } else {
            extractedText = uploadedFile.buffer.toString('utf-8');
        }

        const aiResponse = await aiClient.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
                {
                    role: "system",
                    content: "You are reviewing a document submitted by the user."
                },
                {
                    role: "user",
                    content: `Here is the document:\n${extractedText}\n\nQuestion:\n${prompt}`
                }
            ]
        });

        res.json({
            reply: aiResponse.choices[0].message.content
        });

    } catch (err) {
        console.error("File processing error:", err);
        res.status(500).json({
            error: "Unable to process the uploaded file"
        });
    }
});


// ====== Server Start ======
const PORT = process.env.PORT || 8000;

server.listen(PORT, () => {
    console.log(`🚀 Backend is running on port ${PORT}`);
    
});