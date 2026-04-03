import { GoogleGenAI, Type } from "@google/genai";
import { Task, TaskStatus } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function decomposeGoal(goal: string): Promise<Task[]> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Decompose the following goal into a list of 3-5 logical, sequential tasks for an autonomous agent: "${goal}"`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
          },
          required: ["title", "description"],
        },
      },
    },
  });

  const rawTasks = JSON.parse(response.text || "[]");
  return rawTasks.map((t: any, i: number) => ({
    id: `task-${i}`,
    title: t.title,
    description: t.description,
    status: TaskStatus.PENDING,
  }));
}

export async function executeTask(goal: string, task: Task, previousTasks: Task[]): Promise<{ result: string; thought: string }> {
  const context = previousTasks
    .filter(t => t.status === TaskStatus.COMPLETED)
    .map(t => `Task: ${t.title}\nResult: ${t.result}`)
    .join("\n\n");

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `
      Goal: ${goal}
      Current Task: ${task.title} (${task.description})
      
      Context from previous tasks:
      ${context || "No previous tasks completed yet."}
      
      Execute this task. Provide your internal "thought" process and then the final "result".
    `,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          thought: { type: Type.STRING, description: "Your internal reasoning for this specific task." },
          result: { type: Type.STRING, description: "The outcome or information gathered from this task." },
        },
        required: ["thought", "result"],
      },
    },
  });

  return JSON.parse(response.text || '{"thought": "Error", "result": "Failed to execute"}');
}
