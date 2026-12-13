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
    const clean=(v,n)=>String(v||"").trim().slice(0,n);
    const choice=clean(body.choice,120),situation=clean(body.situation,500);
    if(!choice||!situation)return json({error:"A choice and situation are required."},400);
    const prompt=[
      "You write short, natural, playful message options for Make Am.",
      "Generate exactly 3 distinct ways to phrase or present the selected choice in the given situation.",
      "Keep the same meaning and choice. Be warm, concise, locally natural, respectful, and do not invent facts.",
      "Return only valid JSON in this exact shape: {\\"suggestions\\":[\\"...\\",\\"...\\",\\"...\\"]}.",
      "Situation: "+situation,"Extra context: "+clean(body.details,500),
      "Template: "+clean(body.template,80),"Recipient: "+clean(body.recipient,60),
      "Selected choice: "+choice
    ].join("\\n");
    try{
      const result=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",{
        method:"POST",headers:{"content-type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},
        body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.9,responseMimeType:"application/json"}})
      });
      const payload=await result.json();
      if(!result.ok)return json({error:"AI request failed. Please try again shortly."},502);
      const raw=payload.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"";
      const parsed=JSON.parse(raw);
      const suggestions=Array.isArray(parsed.suggestions)?parsed.suggestions.map(x=>clean(x,180)).filter(Boolean).slice(0,3):[];
      if(!suggestions.length)return json({error:"AI returned no suggestions. Try again."},502);
      return json({suggestions});
    }catch{return json({error:"Could not generate suggestions right now."},502)}
  }
};
