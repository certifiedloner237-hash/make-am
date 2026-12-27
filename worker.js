const ALLOWED_ORIGIN = "https://certifiedloner237-hash.github.io";
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: {
    "content-type":"application/json; charset=utf-8",
    "access-control-allow-origin":ALLOWED_ORIGIN,
    "access-control-allow-methods":"POST, OPTIONS",
    "access-control-allow-headers":"content-type",
    "vary":"Origin","cache-control":"no-store"
  }});
}
export default {
  async fetch(request, env) {
    const origin=request.headers.get("Origin")||"";
    if(origin!==ALLOWED_ORIGIN)return json({error:"Origin not allowed."},403);
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{
      "access-control-allow-origin":ALLOWED_ORIGIN,"access-control-allow-methods":"POST, OPTIONS",
      "access-control-allow-headers":"content-type","access-control-max-age":"86400","vary":"Origin"
    }});
    const url=new URL(request.url);
    if(url.pathname!=="/generate")return json({error:"Not found."},404);
    if(request.method!=="POST")return json({error:"Method not allowed."},405);
    if(!env.GEMINI_API_KEY)return json({error:"AI service is not configured yet."},503);
    let body;try{body=await request.json()}catch{return json({error:"Invalid request."},400)}
    if(!body||typeof body!=="object")return json({error:"Invalid request."},400);
    const clean=(v,n)=>String(v||"").trim().slice(0,n);
    const field=clean(body.field,30),fieldLabel=clean(body.fieldLabel,80);
    const current=clean(body.current||body.choice,600),situation=clean(body.situation,500);
    if(!situation)return json({error:"Type your question first."},400);
    const prompt=[
      "You are the Make Am writing assistant. Help the creator rewrite one field in a playful, natural, locally fluent way.",
      "Generate exactly 3 distinct alternatives for the requested field. Preserve the original intent and context.",
      "For teasing lines, return 3 short lines separated by newline characters in each suggestion. For choices, return a comma-separated set of concise choices.",
      "Keep wording respectful, natural, concise, and suitable for the selected template. Never add pressure, threats, or invented personal facts.",
      "Return only valid JSON in this exact shape: {\"suggestions\":[\"...\",\"...\",\"...\"]}.",
      "Field: "+(fieldLabel||field||"Message"),
      "Current wording: "+(current||"(empty, write new options)"),
      "Situation/question: "+situation,
      "Extra message: "+clean(body.details,500),
      "Existing teasing lines: "+clean(body.teasing,600),
      "Template: "+clean(body.template,80),
      "Recipient: "+clean(body.recipient,60)
    ].join("\n");
    try{
      const result=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",{
        method:"POST",headers:{"content-type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},
        body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.9,responseMimeType:"application/json"}})
      });
      const payload=await result.json();
      if(!result.ok){const message=payload.error?.message||"The AI provider rejected the request.";return json({error:message.slice(0,220)},502);}
      const raw=payload.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"";
      const parsed=JSON.parse(raw);
      const suggestions=Array.isArray(parsed.suggestions)?parsed.suggestions.map(x=>clean(x,180)).filter(Boolean).slice(0,3):[];
      if(!suggestions.length)return json({error:"AI returned no suggestions. Try again."},502);
      return json({suggestions});
    }catch(error){return json({error:(error?.message||"Could not generate suggestions right now.").slice(0,220)},502)}
  }
};
