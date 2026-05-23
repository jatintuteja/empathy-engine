from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import os
import base64
import json
import re
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()

app = Flask(__name__, static_folder='../frontend', static_url_path='')
CORS(app)

# Configure Gemini
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

PERSPECTIVE_PROMPT = """Analyze this image deeply and generate 4 distinct human perspectives on what is shown.

For each perspective, provide:
1. **perspective_title**: An evocative title (e.g., "The Child's Eye", "The Elderly Vendor", "The Immigrant", "The Historian")
2. **narrative**: A rich, emotional 3-4 sentence narrative from that person's viewpoint. Make it deeply human, sensory, and specific.
3. **emotional_tone**: The dominant emotion (e.g., wonder, melancholy, hope, anxiety, nostalgia)
4. **key_observation**: One specific visual detail this person would notice that others might miss

Format your response as a valid JSON array like this:
[
  {
    "perspective_title": "...",
    "narrative": "...",
    "emotional_tone": "...",
    "key_observation": "..."
  }
]

Make each perspective radically different in worldview, age, culture, profession, or life experience. The narratives should feel like genuine human stories, not generic descriptions. Be poetic but grounded."""


def extract_json_from_text(text):
    """Extract JSON array from Gemini's response text."""
    # Try to find JSON array pattern
    json_match = re.search(r'\[.*?\]', text, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group(0))
        except json.JSONDecodeError:
            pass

    # Try entire text
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    return None


@app.route("/")
def index():
    return send_from_directory('../frontend', 'index.html')


@app.route("/api/health")
def health():
    return jsonify({"status": "ok", "message": "Empathy Engine is running"})


@app.route("/api/analyze", methods=["POST"])
def analyze():
    try:
        data = request.get_json()

        if not data or "imageBase64" not in data:
            return jsonify({"error": "No image provided"}), 400

        if not GEMINI_API_KEY:
            return jsonify({"error": "GEMINI_API_KEY not configured"}), 500

        image_base64 = data["imageBase64"]
        mime_type = data.get("mimeType", "image/jpeg")

        # Decode and prepare image for Gemini
        image_bytes = base64.b64decode(image_base64)

        # Initialize model
        model = genai.GenerativeModel('gemini-3.5-flash')

        # Create image part
        image_part = {"mime_type": mime_type, "data": image_bytes}

        # Generate content
        response = model.generate_content([PERSPECTIVE_PROMPT, image_part])
        response_text = response.text

        # Extract perspectives
        perspectives = extract_json_from_text(response_text)

        if perspectives is None:
            return jsonify({
                "error": "Failed to parse AI response",
                "raw": response_text
            }), 500

        return jsonify({
            "success": True,
            "perspectives": perspectives,
            "count": len(perspectives)
        })

    except Exception as e:
        print(f"Analysis error: {str(e)}")
        return jsonify({
            "error": "Failed to analyze image",
            "details": str(e)
        }), 500


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
