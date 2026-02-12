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
    const { ideaTitle } = await req.json();
    
    console.log('Checking patent for:', ideaTitle);
    
    // Search Google Patents using their public search
    const searchQuery = encodeURIComponent(ideaTitle);
    const response = await fetch(
      `https://patents.google.com/xhr/query?url=q%3D${searchQuery}%26oq%3D${searchQuery}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; PatentChecker/1.0)',
        }
      }
    );

    if (!response.ok) {
      console.error('Google Patents API error:', response.status);
      // If API fails, search using a simple text approach
      const fallbackResponse = await fetch(
        `https://patents.google.com/?q=${searchQuery}`,
        {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; PatentChecker/1.0)',
          }
        }
      );
      
      const html = await fallbackResponse.text();
      const hasResults = html.includes('patent') && !html.includes('No results found');
      
      if (hasResults) {
        return new Response(
          JSON.stringify({
            hasPatent: true,
            patentInfo: 'Similar patents may exist. The idea involves technology or methods that appear in existing patent databases. Consider modifying your approach or consulting a patent attorney.'
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        return new Response(
          JSON.stringify({
            hasPatent: false,
            patentInfo: 'No direct patents found for this specific idea.'
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    const data = await response.json();
    
    // Check if there are any patent results
    const hasPatents = data.results && data.results.cluster && data.results.cluster.length > 0;
    
    if (hasPatents) {
      const firstPatent = data.results.cluster[0];
      const patentNumber = firstPatent.patent_number || 'Unknown';
      const patentTitle = firstPatent.title || 'Similar technology';
      
      return new Response(
        JSON.stringify({
          hasPatent: true,
          patentInfo: `Patent ${patentNumber} exists: "${patentTitle}". Consider modifying your approach or consulting a patent attorney.`
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      return new Response(
        JSON.stringify({
          hasPatent: false,
          patentInfo: 'No direct patents found for this specific idea.'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

  } catch (error) {
    console.error('Error in check-patent function:', error);
    // On error, we default to "no patent" to not block users
    return new Response(
      JSON.stringify({
        hasPatent: false,
        patentInfo: 'Unable to verify patent status. Proceed with your own patent search.'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
