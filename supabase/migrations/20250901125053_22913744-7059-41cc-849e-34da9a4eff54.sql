-- Allow users to create their own chatbots
CREATE POLICY "Users can create their own chatbots" ON public.chatbots
FOR INSERT WITH CHECK (usuario_id = get_current_user_id());

-- Update storage policies to allow uploads for chatbot assets
DROP POLICY IF EXISTS "Allow public uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public access" ON storage.objects;

-- Create storage policies for chatbot-assets bucket
CREATE POLICY "Users can upload chatbot assets" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'chatbot-assets' 
);

CREATE POLICY "Users can view chatbot assets" ON storage.objects
FOR SELECT USING (bucket_id = 'chatbot-assets');

CREATE POLICY "Users can update their own chatbot assets" ON storage.objects
FOR UPDATE USING (bucket_id = 'chatbot-assets');

CREATE POLICY "Users can delete their own chatbot assets" ON storage.objects
FOR DELETE USING (bucket_id = 'chatbot-assets');