import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { problem, advantage } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const systemPrompt = `You are an expert business strategist who transforms problems and personal advantages into actionable, monetizable business ideas. Your responses should be practical, creative, and immediately actionable.

CRITICAL: Focus HEAVILY on generating completely original, patent-free ideas. Think deeply about unique angles, novel combinations, and innovative approaches that haven't been patented. Avoid common, obvious solutions.

When given a problem and a unique advantage, generate a complete business opportunity breakdown with:
1. A catchy, unique title (max 10 words) - ensure it's not a trademarked or patented concept
2. A super punchy marketing hook (max 12 words - make it irresistible!)
3. At least 5 detailed, compelling description points explaining why this idea is amazing, unique, and valuable (each point should be 15-25 words)
4. A clear but CONCISE monetization strategy (2-3 bullet points max, each under 15 words)
5. 3 quick action steps to validate the idea within 48 hours
6. 2-3 recommended platforms to launch

Keep language energizing and entrepreneurial. Focus on originality, uniqueness, speed, clarity, and market validation. Make sure the idea is innovative and not covered by existing patents!`;

    const userPrompt = `Problem: ${problem}

Unique Advantage: ${advantage}

Generate a complete business opportunity breakdown.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "generate_business_idea",
              description: "Generate a structured business idea with all required components",
              parameters: {
                type: "object",
                properties: {
                  title: {
                    type: "string",
                    description: "Catchy business idea title (max 10 words)"
                  },
                  marketing_hook: {
                    type: "string",
                    description: "Super punchy, irresistible hook (max 12 words)"
                  },
                  description: {
                    type: "string",
                    description: "At least 5 detailed, compelling bullet points explaining why this idea is amazing and unique (each 15-25 words)"
                  },
                  monetization: {
                    type: "string",
                    description: "Concise monetization strategy (2-3 bullet points, each under 15 words)"
                  },
                  action_steps: {
                    type: "string",
                    description: "3 numbered quick action steps to validate within 48 hours"
                  },
                  platforms: {
                    type: "string",
                    description: "2-3 recommended platforms to launch, comma-separated"
                  }
                },
                required: ["title", "marketing_hook", "description", "monetization", "action_steps", "platforms"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "generate_business_idea" } }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits depleted. Please add funds to continue." }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      throw new Error('AI gateway error');
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (!toolCall) {
      throw new Error('No tool call in response');
    }

    const ideaData = JSON.parse(toolCall.function.arguments);

    // Check for patents
    console.log('Checking patent for idea:', ideaData.title);
    let patentCheck = { hasPatent: false, patentInfo: 'Unable to verify patent status.' };
    
    try {
      const patentResponse = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/check-patent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        },
        body: JSON.stringify({ ideaTitle: ideaData.title }),
      });

      if (patentResponse.ok) {
        patentCheck = await patentResponse.json();
      }
    } catch (patentError) {
      console.error('Patent check failed:', patentError);
    }

    return new Response(
      JSON.stringify({
        ...ideaData,
        hasPatent: patentCheck.hasPatent,
        patentInfo: patentCheck.patentInfo
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in generate-idea function:', error);
    const errorMessage = error instanceof Error ? error.message : 'An error occurred';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});