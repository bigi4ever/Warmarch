# Paints the campaign's pictures on the CPU with an open image model (Lykon/dreamshaper-xl-lightning, licence openrail++).
# Run: python tools/campaign-art.py MODEL_FOLDER tobin dorga ...   (pip install torch diffusers transformers; writes NAME-SEED.png)
# The map pieces start from a render of tools/campaign-map.py with --clear (mapC.jpg, and crops of it: cFort.png, cCast.png).
JOBS = [
 {
  "out": "tobin",
  "w": 832,
  "h": 960,
  "seeds": [
   1
  ],
  "p": "half-length portrait of a weathered old sergeant, about 60 years old, big grey walrus moustache, dented steel kettle helmet with a wide brim, grey wool cloak over chainmail and blue tabard, scar beside the eye, tired wise look, realistic epic fantasy oil painting, cinematic warm rim light, dark smoky background, highly detailed"
 },
 {
  "out": "dorga",
  "w": 832,
  "h": 960,
  "seeds": [
   1
  ],
  "p": "half-length portrait of an elderly orc woman warchief, green weathered skin, long silver white hair in two thick braids with copper rings, one lower tusk capped with brass, red ochre war paint stripes on cheeks, heavy rust brown fur mantle and leather armor, amber eyes, proud stern look, realistic epic fantasy oil painting, cinematic firelight, dark smoky background, highly detailed"
 },
 {
  "out": "voice",
  "w": 832,
  "h": 960,
  "seeds": [
   1
  ],
  "p": "half-length mysterious ghostly hooded figure made of violet mist, deep hood with pure darkness inside, two faint pale turquoise glowing eyes, tattered robe dissolving into cold wind, realistic epic fantasy oil painting, moonlight, graveyard fog, highly detailed"
 },
 {
  "out": "elinB",
  "w": 832,
  "h": 960,
  "seeds": [
   1,
   2
  ],
  "p": "half-length portrait of a woman knight commander, 30 years old, short wavy dark brown hair cut at the jaw, olive skin, hazel eyes, thin scar across cheekbone, full steel plate armor with high steel gorget, engraved pauldrons, deep blue cloak, resolute, realistic epic fantasy oil painting, cinematic warm rim light, dark smoky background",
  "n": "long hair, braid, bare shoulders, crown"
 },
 {
  "out": "dorgaB",
  "w": 832,
  "h": 960,
  "seeds": [
   3
  ],
  "p": "half-length portrait of a proud old orc woman warchief with two big curved ivory tusks rising from her lower jaw over her upper lip, green weathered skin, long silver hair in two thick braids with copper rings, red war paint stripes on cheeks, heavy rust brown fur mantle, high leather collar, amber eyes, realistic epic fantasy oil painting, firelight, dark smoky background",
  "n": "elf, human skin"
 },
 {
  "out": "mapR",
  "w": 1408,
  "h": 704,
  "seeds": [
   1
  ],
  "img": "mapC.jpg",
  "strength": 0.52,
  "steps": 8,
  "p": "aerial photograph of a vast fantasy valley at golden hour, white stone castle with blue roofs, river, snowy rocky mountains, dense pine forest, dirt road, autumn trees, large dark timber fortress with red roofs, photorealistic, atmospheric, highly detailed",
  "n": "toy, miniature, lake"
 },
 {
  "out": "fort",
  "w": 832,
  "h": 832,
  "seeds": [
   1
  ],
  "img": "cFort.png",
  "strength": 0.45,
  "steps": 9,
  "p": "aerial photograph of a menacing dark timber palisade fortress with pointed red roofed towers, sharpened spikes, torches burning, banners, dry autumn plain, golden hour, photorealistic, highly detailed",
  "n": "toy, miniature"
 },
 {
  "out": "cast",
  "w": 832,
  "h": 832,
  "seeds": [
   1
  ],
  "img": "cCast.png",
  "strength": 0.45,
  "steps": 9,
  "p": "aerial photograph of a grand medieval white stone castle with tall blue slate roofs, battlements, lit windows, small village huts at its foot, green trees, golden hour, photorealistic, highly detailed",
  "n": "toy, miniature"
 }
]
import torch, gc, sys, json, time
from diffusers import StableDiffusionXLPipeline as P, StableDiffusionXLImg2ImgPipeline as I
from PIL import Image
jobs=[j for j in JOBS if j['out'] in sys.argv[2:]]; MODEL=sys.argv[1]; torch.set_num_threads(4); D=torch.bfloat16
NEG="cartoon, childish, anime, doll, plastic skin, deformed, extra fingers, text, watermark, signature, frame, nude, cleavage"
p=P.from_pretrained(MODEL,torch_dtype=D,variant='fp16',use_safetensors=True)
with torch.no_grad():
    E=[p.encode_prompt(j['p'],negative_prompt=NEG+', '+j.get('n',''),do_classifier_free_guidance=True) for j in jobs]
p.text_encoder=None;p.text_encoder_2=None;gc.collect()
p.vae.to(torch.float32)
i2=I(**{k:v for k,v in p.components.items()}) 
for j,e in zip(jobs,E):
  for s in j['seeds']:
    t=time.time(); k=dict(prompt_embeds=e[0],negative_prompt_embeds=e[1],pooled_prompt_embeds=e[2],negative_pooled_prompt_embeds=e[3],guidance_scale=2,generator=torch.Generator().manual_seed(s),output_type='latent')
    if 'img' in j:
        im=Image.open(j['img']).convert('RGB').resize((j['w'],j['h']),Image.LANCZOS)
        x=torch.tensor(__import__('numpy').array(im)).permute(2,0,1)[None].float()/127.5-1
        with torch.no_grad(): lat=p.vae.encode(x).latent_dist.mean*p.vae.config.scaling_factor
        r=i2(image=lat.to(D),strength=j['strength'],num_inference_steps=j.get('steps',5),**k).images
    else: r=p(width=j['w'],height=j['h'],num_inference_steps=j.get('steps',5),**k).images
    with torch.no_grad(): o=p.vae.decode(r.float()/p.vae.config.scaling_factor).sample
    o=((o[0].permute(1,2,0)/2+.5).clamp(0,1)*255).byte().numpy(); Image.fromarray(o).save(f"{j['out']}-{s}.png"); print(j['out'],s,round(time.time()-t),flush=True)
