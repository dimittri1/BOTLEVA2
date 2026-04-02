-- Create storage bucket for chatbot assets
INSERT INTO storage.buckets (id, name, public) 
VALUES ('chatbot-assets', 'chatbot-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Create RLS policies for chatbot-assets bucket
CREATE POLICY "Public access for chatbot assets" ON storage.objects
FOR SELECT USING (bucket_id = 'chatbot-assets');

CREATE POLICY "Authenticated users can upload chatbot assets" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'chatbot-assets' AND 
  auth.role() = 'authenticated'
);

CREATE POLICY "Users can update their chatbot assets" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'chatbot-assets' AND 
  auth.role() = 'authenticated'
);

CREATE POLICY "Users can delete their chatbot assets" ON storage.objects
FOR DELETE USING (
  bucket_id = 'chatbot-assets' AND 
  auth.role() = 'authenticated'
);