# How the CV Data Gets Split into Tabs

Here's the simple way the code splits up the ChatGPT response and shows it in the matching tabs:

1. First, get the raw text that contains all sections:
```typescript
// Get the raw text from the ChatGPT response
const extractedText = cvData?.metadata?.extractedData || '';
```

2. Create an object to hold each section's content:
```typescript
// Object to store each section's content
const sections: Record<string, string> = {};
```

3. Split the text into sections (they're separated by double newlines):
```typescript
// Split the text into sections
const sectionTexts = extractedText.split('\n\n');
```

4. For each section, split it into title and content at the colon:
```typescript
sectionTexts.forEach(section => {
  const colonIndex = section.indexOf(':');
  if (colonIndex > -1) {
    // Everything before the colon is the title (e.g. "Identification")
    const title = section.substring(0, colonIndex).trim();
    // Everything after the colon is the content
    const content = section.substring(colonIndex + 1).trim();
    sections[title] = content;
  }
});
```

5. Then in each tab, we either:
   - Show the complete text in the AI Extraction tab:
   ```typescript
   if (category.name === "AI Extraction") {
     return (
       <TabsContent key={category.id} value={category.id.toString()}>
         <div className="whitespace-pre-wrap font-mono text-sm">
           {extractedText || 'No CV data available'}
         </div>
       </TabsContent>
     );
   }
   ```

   - Or show just that tab's matching section:
   ```typescript
   return (
     <TabsContent key={category.id} value={category.id.toString()}>
       <div className="whitespace-pre-wrap font-mono text-sm">
         {sections[category.name] || `No data available for ${category.name}`}
       </div>
     </TabsContent>
   );
   ```

That's it! The code simply:
1. Takes the ChatGPT response text
2. Splits it into sections at every double newline
3. For each section, uses the text before the colon as the title and after as content
4. Shows the content in the tab that matches the title