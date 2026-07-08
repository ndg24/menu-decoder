export async function isFoodRelated(text: string): Promise<boolean> {
  try {
    const response = await fetch(
      'https://api-inference.huggingface.co/models/facebook/bart-large-mnli',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: text,
          parameters: {
            candidate_labels: ['food and cuisine', 'unrelated topic'],
          },
        }),
      }
    );

    if (!response.ok) {
      return true;
    }

    const result = await response.json();
    const labels: string[] = result.labels;
    const scores: number[] = result.scores;
    const foodIndex = labels.indexOf('food and cuisine');
    return foodIndex !== -1 && scores[foodIndex] >= 0.6;
  } catch {
    return true;
  }
}
