import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface Recommendation {
  title: string;
  genre: string;
  reason: string;
  year: number;
  wikipediaTitle: string;
  youtubeTrailerId: string;
}

export interface MovieUpdate {
  title: string;
  releaseDate: string;
  synopsis: string;
  wikipediaTitle: string;
  youtubeTrailerId: string;
}

export async function getRecommendationsByPreferences(genre: string, region: string): Promise<Recommendation[]> {
  if (!genre || !region) {
    return [];
  }

  const prompt = `Recommend 5 outstanding movies based on the following user preferences:
- Genre: ${genre}
- Region/Scope: ${region} (If "Indian Cinema", focus on Bollywood, Tollywood, Kollywood, etc. If "Global Cinema", focus on Hollywood and international. If "India to Global", provide a diverse mix of both Indian and Global movies).

Do not recommend generic lists; pick highly acclaimed or cult-favorite movies that perfectly fit the genre and region.
Provide the title, genre, release year, and a brief reason for the recommendation based on their tastes.
Crucially, provide the exact Wikipedia article title for the movie (e.g., 'The Matrix', 'Inception (film)', 'Pathaan (film)') so we can fetch its poster.
Also, provide a valid 11-character YouTube video ID for the official trailer of the movie.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: "The title of the recommended movie.",
            },
            genre: {
              type: Type.STRING,
              description: "The primary genre of the movie.",
            },
            reason: {
              type: Type.STRING,
              description: "A brief reason why this movie is recommended.",
            },
            year: {
              type: Type.INTEGER,
              description: "The release year of the movie.",
            },
            wikipediaTitle: {
              type: Type.STRING,
              description: "The exact Wikipedia article title for this movie (e.g., 'The Matrix', 'Avatar (2009 film)').",
            },
            youtubeTrailerId: {
              type: Type.STRING,
              description: "The exact 11-character YouTube video ID for the official trailer (e.g., 'dQw4w9WgXcQ').",
            },
          },
          required: ["title", "genre", "reason", "year", "wikipediaTitle", "youtubeTrailerId"],
        },
      },
    },
  });

  const text = response.text;
  if (!text) return [];
  
  try {
    return JSON.parse(text) as Recommendation[];
  } catch (e) {
    console.error("Failed to parse recommendations", e);
    return [];
  }
}

export async function getMovieUpdates(): Promise<MovieUpdate[]> {
  const prompt = `Search for 6 of the most anticipated upcoming movie releases, ensuring a mix of Indian (Bollywood, Pan-India) and Global (Hollywood) movies. Return a JSON array of objects, each with 'title', 'releaseDate', 'synopsis', the exact 'wikipediaTitle' for the movie's Wikipedia article, and a valid 11-character 'youtubeTrailerId' for the official trailer or teaser.`;
  
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "Movie title" },
            releaseDate: { type: Type.STRING, description: "Expected release date" },
            synopsis: { type: Type.STRING, description: "Brief synopsis of the movie" },
            wikipediaTitle: { type: Type.STRING, description: "The exact Wikipedia article title for this movie." },
            youtubeTrailerId: { type: Type.STRING, description: "The exact 11-character YouTube video ID for the official trailer/teaser." }
          },
          required: ["title", "releaseDate", "synopsis", "wikipediaTitle", "youtubeTrailerId"]
        }
      }
    }
  });

  const text = response.text;
  if (!text) return [];

  try {
    return JSON.parse(text) as MovieUpdate[];
  } catch (e) {
    console.error("Failed to parse movie updates", e);
    return [];
  }
}
