import OpenAI from "openai";

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OPENAI_API_KEY environment variable is required");
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

export interface ParsedAddress {
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
}

export async function parseAddress(rawAddress: string): Promise<ParsedAddress> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are an address parsing expert. Extract structured address components from the given address string. Respond with JSON in this format: { 'streetAddress': string, 'city': string, 'state': string, 'zipCode': string }",
        },
        {
          role: "user",
          content: rawAddress,
        },
      ],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(response.choices[0].message.content);

    return {
      streetAddress: result.streetAddress || '',
      city: result.city || '',
      state: result.state || '',
      zipCode: result.zipCode || '',
    };
  } catch (error) {
    console.error('Error parsing address:', error);
    throw new Error(`Failed to parse address: ${error instanceof Error ? error.message : String(error)}`);
  }
}
