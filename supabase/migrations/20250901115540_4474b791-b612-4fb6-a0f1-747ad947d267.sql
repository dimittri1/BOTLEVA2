-- Add new columns for enhanced chatbot features
ALTER TABLE chatbots 
ADD COLUMN IF NOT EXISTS modo_conteudos JSONB DEFAULT '{"inicio": "", "ajuda": ""}'::jsonb,
ADD COLUMN IF NOT EXISTS style_config JSONB DEFAULT '{
  "position": "bottom-right",
  "offset": {"x": 20, "y": 20},
  "iconStyle": "circular", 
  "iconAnimation": "pulse",
  "openAnimation": "fade",
  "borderRadius": 50,
  "borderColor": "#3CB351",
  "shadowType": "soft",
  "theme": "auto",
  "colors": {
    "primary": "#3CB351",
    "secondary": "#F4B400", 
    "accent": "#1A1A1A",
    "background": "#FFFFFF",
    "text": "#000000"
  }
}'::jsonb;