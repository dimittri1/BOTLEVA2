import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Palette, Check } from 'lucide-react';

export interface ChatbotTemplate {
  id: string;
  name: string;
  category: string;
  preview: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
  };
  position: 'bottom-right' | 'bottom-left';
  iconStyle: 'circular' | 'square' | 'ghost';
  iconAnimation: 'pulse' | 'bounce' | 'float' | 'none' | 'spin' | 'ping' | 'wiggle';
  openAnimation: 'fade' | 'slide' | 'scale' | 'flip' | 'zoom';
  borderRadius: number;
  borderColor: string;
  shadowType: 'none' | 'soft' | 'strong' | 'glow' | 'neon';
}

const chatbotTemplates: ChatbotTemplate[] = [
  // Profissional
  { id: 'prof-1', name: 'Corporate Blue', category: 'Profissional', preview: '💼', colors: { primary: '#1E40AF', secondary: '#3B82F6', accent: '#60A5FA', background: '#FFFFFF', text: '#1F2937' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'pulse', openAnimation: 'fade', borderRadius: 50, borderColor: '#1E40AF', shadowType: 'soft' },
  { id: 'prof-2', name: 'Executive Gray', category: 'Profissional', preview: '🏢', colors: { primary: '#374151', secondary: '#6B7280', accent: '#9CA3AF', background: '#FFFFFF', text: '#111827' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'none', openAnimation: 'slide', borderRadius: 8, borderColor: '#374151', shadowType: 'strong' },
  { id: 'prof-3', name: 'Business Green', category: 'Profissional', preview: '📊', colors: { primary: '#059669', secondary: '#10B981', accent: '#34D399', background: '#FFFFFF', text: '#065F46' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'float', openAnimation: 'scale', borderRadius: 40, borderColor: '#059669', shadowType: 'glow' },
  { id: 'prof-4', name: 'Tech Purple', category: 'Profissional', preview: '💻', colors: { primary: '#7C3AED', secondary: '#8B5CF6', accent: '#A78BFA', background: '#FFFFFF', text: '#581C87' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'pulse', openAnimation: 'zoom', borderRadius: 45, borderColor: '#7C3AED', shadowType: 'neon' },
  { id: 'prof-5', name: 'Finance Gold', category: 'Profissional', preview: '💰', colors: { primary: '#D97706', secondary: '#F59E0B', accent: '#FCD34D', background: '#FFFFFF', text: '#92400E' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'bounce', openAnimation: 'flip', borderRadius: 12, borderColor: '#D97706', shadowType: 'soft' },
  
  // E-commerce
  { id: 'ecom-1', name: 'Shopping Orange', category: 'E-commerce', preview: '🛒', colors: { primary: '#EA580C', secondary: '#FB923C', accent: '#FED7AA', background: '#FFFFFF', text: '#9A3412' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'wiggle', openAnimation: 'slide', borderRadius: 50, borderColor: '#EA580C', shadowType: 'strong' },
  { id: 'ecom-2', name: 'Store Red', category: 'E-commerce', preview: '🏪', colors: { primary: '#DC2626', secondary: '#EF4444', accent: '#FCA5A5', background: '#FFFFFF', text: '#991B1B' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'pulse', openAnimation: 'fade', borderRadius: 35, borderColor: '#DC2626', shadowType: 'glow' },
  { id: 'ecom-3', name: 'Market Green', category: 'E-commerce', preview: '🛍️', colors: { primary: '#16A34A', secondary: '#22C55E', accent: '#86EFAC', background: '#FFFFFF', text: '#15803D' }, position: 'bottom-left', iconStyle: 'square', iconAnimation: 'float', openAnimation: 'scale', borderRadius: 15, borderColor: '#16A34A', shadowType: 'soft' },
  { id: 'ecom-4', name: 'Fashion Pink', category: 'E-commerce', preview: '👗', colors: { primary: '#DB2777', secondary: '#EC4899', accent: '#F9A8D4', background: '#FFFFFF', text: '#BE185D' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'bounce', openAnimation: 'zoom', borderRadius: 60, borderColor: '#DB2777', shadowType: 'neon' },
  { id: 'ecom-5', name: 'Electronics Blue', category: 'E-commerce', preview: '📱', colors: { primary: '#0EA5E9', secondary: '#38BDF8', accent: '#BAE6FD', background: '#FFFFFF', text: '#0C4A6E' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'spin', openAnimation: 'flip', borderRadius: 10, borderColor: '#0EA5E9', shadowType: 'strong' },
  
  // Saúde
  { id: 'health-1', name: 'Medical Blue', category: 'Saúde', preview: '🏥', colors: { primary: '#2563EB', secondary: '#3B82F6', accent: '#DBEAFE', background: '#FFFFFF', text: '#1E3A8A' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'pulse', openAnimation: 'fade', borderRadius: 50, borderColor: '#2563EB', shadowType: 'soft' },
  { id: 'health-2', name: 'Hospital Green', category: 'Saúde', preview: '🩺', colors: { primary: '#059669', secondary: '#10B981', accent: '#D1FAE5', background: '#FFFFFF', text: '#064E3B' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'float', openAnimation: 'slide', borderRadius: 45, borderColor: '#059669', shadowType: 'glow' },
  { id: 'health-3', name: 'Clinic White', category: 'Saúde', preview: '⚕️', colors: { primary: '#6B7280', secondary: '#9CA3AF', accent: '#F3F4F6', background: '#FFFFFF', text: '#374151' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'none', openAnimation: 'scale', borderRadius: 8, borderColor: '#6B7280', shadowType: 'soft' },
  { id: 'health-4', name: 'Wellness Purple', category: 'Saúde', preview: '🧘', colors: { primary: '#8B5CF6', secondary: '#A78BFA', accent: '#EDE9FE', background: '#FFFFFF', text: '#6B21A8' }, position: 'bottom-left', iconStyle: 'circular', iconAnimation: 'bounce', openAnimation: 'zoom', borderRadius: 40, borderColor: '#8B5CF6', shadowType: 'neon' },
  { id: 'health-5', name: 'Pharmacy Red', category: 'Saúde', preview: '💊', colors: { primary: '#EF4444', secondary: '#F87171', accent: '#FEE2E2', background: '#FFFFFF', text: '#DC2626' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'wiggle', openAnimation: 'flip', borderRadius: 12, borderColor: '#EF4444', shadowType: 'strong' },
  
  // Educação
  { id: 'edu-1', name: 'School Blue', category: 'Educação', preview: '🎓', colors: { primary: '#1D4ED8', secondary: '#3B82F6', accent: '#DBEAFE', background: '#FFFFFF', text: '#1E3A8A' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'pulse', openAnimation: 'fade', borderRadius: 50, borderColor: '#1D4ED8', shadowType: 'soft' },
  { id: 'edu-2', name: 'University Green', category: 'Educação', preview: '📚', colors: { primary: '#16A34A', secondary: '#22C55E', accent: '#DCFCE7', background: '#FFFFFF', text: '#15803D' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'float', openAnimation: 'slide', borderRadius: 15, borderColor: '#16A34A', shadowType: 'glow' },
  { id: 'edu-3', name: 'Learning Orange', category: 'Educação', preview: '🍎', colors: { primary: '#EA580C', secondary: '#FB923C', accent: '#FED7AA', background: '#FFFFFF', text: '#9A3412' }, position: 'bottom-left', iconStyle: 'circular', iconAnimation: 'bounce', openAnimation: 'scale', borderRadius: 35, borderColor: '#EA580C', shadowType: 'strong' },
  { id: 'edu-4', name: 'Kids Yellow', category: 'Educação', preview: '🎨', colors: { primary: '#EAB308', secondary: '#FDE047', accent: '#FEF3C7', background: '#FFFFFF', text: '#A16207' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'wiggle', openAnimation: 'zoom', borderRadius: 60, borderColor: '#EAB308', shadowType: 'neon' },
  { id: 'edu-5', name: 'Academic Purple', category: 'Educação', preview: '🔬', colors: { primary: '#7C3AED', secondary: '#A78BFA', accent: '#EDE9FE', background: '#FFFFFF', text: '#581C87' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'spin', openAnimation: 'flip', borderRadius: 10, borderColor: '#7C3AED', shadowType: 'soft' },
  
  // Tecnologia
  { id: 'tech-1', name: 'AI Blue', category: 'Tecnologia', preview: '🤖', colors: { primary: '#0EA5E9', secondary: '#38BDF8', accent: '#BAE6FD', background: '#FFFFFF', text: '#0C4A6E' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'pulse', openAnimation: 'fade', borderRadius: 50, borderColor: '#0EA5E9', shadowType: 'glow' },
  { id: 'tech-2', name: 'Code Green', category: 'Tecnologia', preview: '💻', colors: { primary: '#10B981', secondary: '#34D399', accent: '#D1FAE5', background: '#FFFFFF', text: '#065F46' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'float', openAnimation: 'slide', borderRadius: 8, borderColor: '#10B981', shadowType: 'neon' },
  { id: 'tech-3', name: 'Cyber Purple', category: 'Tecnologia', preview: '🔮', colors: { primary: '#8B5CF6', secondary: '#A78BFA', accent: '#EDE9FE', background: '#000000', text: '#FFFFFF' }, position: 'bottom-left', iconStyle: 'circular', iconAnimation: 'bounce', openAnimation: 'scale', borderRadius: 40, borderColor: '#8B5CF6', shadowType: 'neon' },
  { id: 'tech-4', name: 'Data Orange', category: 'Tecnologia', preview: '📊', colors: { primary: '#F59E0B', secondary: '#FCD34D', accent: '#FEF3C7', background: '#FFFFFF', text: '#92400E' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'wiggle', openAnimation: 'zoom', borderRadius: 12, borderColor: '#F59E0B', shadowType: 'strong' },
  { id: 'tech-5', name: 'Security Red', category: 'Tecnologia', preview: '🔒', colors: { primary: '#DC2626', secondary: '#F87171', accent: '#FEE2E2', background: '#FFFFFF', text: '#991B1B' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'spin', openAnimation: 'flip', borderRadius: 45, borderColor: '#DC2626', shadowType: 'soft' },
  
  // Lifestyle
  { id: 'life-1', name: 'Fitness Green', category: 'Lifestyle', preview: '💪', colors: { primary: '#16A34A', secondary: '#22C55E', accent: '#86EFAC', background: '#FFFFFF', text: '#15803D' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'bounce', openAnimation: 'fade', borderRadius: 50, borderColor: '#16A34A', shadowType: 'glow' },
  { id: 'life-2', name: 'Travel Blue', category: 'Lifestyle', preview: '✈️', colors: { primary: '#0EA5E9', secondary: '#38BDF8', accent: '#BAE6FD', background: '#FFFFFF', text: '#0C4A6E' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'float', openAnimation: 'slide', borderRadius: 35, borderColor: '#0EA5E9', shadowType: 'strong' },
  { id: 'life-3', name: 'Food Orange', category: 'Lifestyle', preview: '🍕', colors: { primary: '#EA580C', secondary: '#FB923C', accent: '#FED7AA', background: '#FFFFFF', text: '#9A3412' }, position: 'bottom-left', iconStyle: 'square', iconAnimation: 'wiggle', openAnimation: 'scale', borderRadius: 15, borderColor: '#EA580C', shadowType: 'soft' },
  { id: 'life-4', name: 'Beauty Pink', category: 'Lifestyle', preview: '💄', colors: { primary: '#EC4899', secondary: '#F9A8D4', accent: '#FCE7F3', background: '#FFFFFF', text: '#BE185D' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'pulse', openAnimation: 'zoom', borderRadius: 60, borderColor: '#EC4899', shadowType: 'neon' },
  { id: 'life-5', name: 'Gaming Purple', category: 'Lifestyle', preview: '🎮', colors: { primary: '#7C3AED', secondary: '#A78BFA', accent: '#EDE9FE', background: '#1F2937', text: '#FFFFFF' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'spin', openAnimation: 'flip', borderRadius: 10, borderColor: '#7C3AED', shadowType: 'neon' },
  
  // Premium
  { id: 'prem-1', name: 'Luxury Gold', category: 'Premium', preview: '👑', colors: { primary: '#D97706', secondary: '#FCD34D', accent: '#FEF3C7', background: '#FFFFFF', text: '#92400E' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'pulse', openAnimation: 'fade', borderRadius: 50, borderColor: '#D97706', shadowType: 'glow' },
  { id: 'prem-2', name: 'Diamond Black', category: 'Premium', preview: '💎', colors: { primary: '#111827', secondary: '#374151', accent: '#6B7280', background: '#FFFFFF', text: '#000000' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'float', openAnimation: 'slide', borderRadius: 8, borderColor: '#111827', shadowType: 'strong' },
  { id: 'prem-3', name: 'Platinum Silver', category: 'Premium', preview: '⭐', colors: { primary: '#6B7280', secondary: '#9CA3AF', accent: '#E5E7EB', background: '#FFFFFF', text: '#374151' }, position: 'bottom-left', iconStyle: 'circular', iconAnimation: 'bounce', openAnimation: 'scale', borderRadius: 40, borderColor: '#6B7280', shadowType: 'neon' },
  { id: 'prem-4', name: 'Rose Gold', category: 'Premium', preview: '🌹', colors: { primary: '#E11D48', secondary: '#F43F5E', accent: '#FECDD3', background: '#FFFFFF', text: '#BE123C' }, position: 'bottom-right', iconStyle: 'circular', iconAnimation: 'wiggle', openAnimation: 'zoom', borderRadius: 45, borderColor: '#E11D48', shadowType: 'soft' },
  { id: 'prem-5', name: 'Emerald Green', category: 'Premium', preview: '💚', colors: { primary: '#059669', secondary: '#10B981', accent: '#D1FAE5', background: '#FFFFFF', text: '#064E3B' }, position: 'bottom-right', iconStyle: 'square', iconAnimation: 'spin', openAnimation: 'flip', borderRadius: 12, borderColor: '#059669', shadowType: 'glow' }
];

interface ChatbotTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (template: ChatbotTemplate) => void;
}

export default function ChatbotTemplateModal({
  isOpen,
  onClose,
  onSelectTemplate
}: ChatbotTemplateModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

  const categories = ['Todos', ...Array.from(new Set(chatbotTemplates.map(t => t.category)))];

  const filteredTemplates = chatbotTemplates.filter(template => {
    const matchesSearch = template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         template.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'Todos' || template.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleSelectTemplate = (template: ChatbotTemplate) => {
    onSelectTemplate(template);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5" />
            Templates de Chatbot ({chatbotTemplates.length} disponíveis)
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search and Filter */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Buscar templates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              {categories.map(category => (
                <Badge
                  key={category}
                  variant={selectedCategory === category ? "default" : "outline"}
                  className="cursor-pointer hover:bg-primary/10"
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </Badge>
              ))}
            </div>
          </div>

          {/* Templates Grid */}
          <ScrollArea className="h-[500px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-1">
              {filteredTemplates.map(template => (
                <Card
                  key={template.id}
                  className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-105"
                  onClick={() => handleSelectTemplate(template)}
                >
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      {/* Preview */}
                      <div className="flex items-center justify-between">
                        <div
                          className="w-12 h-12 rounded-full flex items-center justify-center text-2xl shadow-md"
                          style={{
                            backgroundColor: template.colors.primary,
                            color: template.colors.background,
                            borderRadius: template.iconStyle === 'square' ? '8px' : '50%'
                          }}
                        >
                          {template.preview}
                        </div>
                        <Badge variant="secondary" className="text-xs">
                          {template.category}
                        </Badge>
                      </div>

                      {/* Name */}
                      <h3 className="font-semibold text-sm">{template.name}</h3>

                      {/* Color Palette */}
                      <div className="flex gap-2">
                        <div
                          className="w-6 h-6 rounded border border-gray-200"
                          style={{ backgroundColor: template.colors.primary }}
                          title="Cor primária"
                        />
                        <div
                          className="w-6 h-6 rounded border border-gray-200"
                          style={{ backgroundColor: template.colors.secondary }}
                          title="Cor secundária"
                        />
                        <div
                          className="w-6 h-6 rounded border border-gray-200"
                          style={{ backgroundColor: template.colors.accent }}
                          title="Cor de destaque"
                        />
                      </div>

                      {/* Features */}
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="outline" className="text-xs">
                          {template.iconAnimation}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {template.shadowType}
                        </Badge>
                      </div>

                      {/* Apply Button */}
                      <Button
                        size="sm"
                        className="w-full"
                        style={{ backgroundColor: template.colors.primary }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectTemplate(template);
                        }}
                      >
                        <Check className="w-4 h-4 mr-2" />
                        Aplicar Template
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {filteredTemplates.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <Palette className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Nenhum template encontrado para "{searchTerm}"</p>
                <p className="text-sm">Tente buscar por outra categoria ou termo</p>
              </div>
            )}
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}