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
      model: "gpt-4o", 
      messages: [
        {
          role: "system",
          content: "You are an address parsing expert. Extract structured address components from the given address string. Convert all field names to camelCase. Respond with JSON in this format: { 'streetAddress': string, 'city': string, 'state': string, 'zipCode': string }",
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

export interface ParsedName {
  firstName: string;
  middleName: string;
  lastName: string;
}

export function parseName(fullName: string): ParsedName {
  const nameParts = fullName.trim().split(/\s+/);

  if (nameParts.length === 0) {
    return { firstName: '', middleName: '', lastName: '' };
  }

  if (nameParts.length === 1) {
    return { firstName: nameParts[0], middleName: '', lastName: '' };
  }

  if (nameParts.length === 2) {
    return { firstName: nameParts[0], middleName: '', lastName: nameParts[1] };
  }

  // For 3 or more parts, take first word as firstName, last word as lastName,
  // and everything in between as middleName
  const firstName = nameParts[0];
  const lastName = nameParts[nameParts.length - 1];
  const middleName = nameParts.slice(1, -1).join(' ');

  return { firstName, middleName, lastName };
}