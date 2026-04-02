import { useState } from 'react';
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Palette, Circle, Square, Move3D, Sparkles, Waves, Target, Wand2, Zap, RotateCcw } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

interface StyleConfig {
  position: 'bottom-right' | 'bottom-left';
  offset: { x: number; y: number };
  iconStyle: 'circular' | 'square';
  iconSize: number;
  iconAnimation: 'pulse' | 'bounce' | 'float' | 'none' | 'spin' | 'ping' | 'wiggle' | 'shake' | 'glow';
  openAnimation: 'fade' | 'slide' | 'scale';
  borderWidth: number;
  animationSpeed?: 'slow' | 'medium' | 'fast';
  theme: 'light' | 'dark' | 'auto';
  backgroundTransparent?: boolean;
  removeShadow?: boolean;
  borderRadius?: number; // 0-50 para controle único de arredondamento
  colors: {
    header: string;
    messageBackground: string;
    text: string;
  };
}

interface ChatbotStyleEditorProps {
  styleConfig: StyleConfig;
  onStyleChange: (config: StyleConfig) => void;
}

export default function ChatbotStyleEditor({ styleConfig, onStyleChange }: ChatbotStyleEditorProps) {
  const { toast } = useToast();

  const handleConfigChange = (key: string, value: any) => {
    console.log(`Style change: ${key} = ${value}`);
    const newConfig = {
      ...styleConfig,
      [key]: value
    };
    console.log('New style config:', newConfig);
    onStyleChange(newConfig);
  };

  const handleColorChange = (colorKey: string, value: string) => {
    console.log(`Color change: ${colorKey} = ${value}`);
    const newConfig = {
      ...styleConfig,
      colors: {
        ...styleConfig.colors,
        [colorKey]: value
      }
    };
    console.log('New style config with colors:', newConfig);
    onStyleChange(newConfig);
  };

  const handleOffsetChange = (axis: 'x' | 'y', value: number) => {
    console.log(`Offset change: ${axis} = ${value}`);
    const newConfig = {
      ...styleConfig,
      offset: {
        ...styleConfig.offset,
        [axis]: value
      }
    };
    console.log('New style config with offset:', newConfig);
    onStyleChange(newConfig);
  };

  const presetColors = {
    header: ['#3CB351', '#2563eb', '#dc2626', '#7c3aed', '#ea580c', '#0891b2', '#059669', '#d946ef'],
    messageBackground: ['#FFFFFF', '#F8F9FA', '#F1F5F9', '#E8F5E9', '#E3F2FD', '#FFF3E0', '#F3E5F5', '#1F2937', '#0F172A', '#18181B'],
    text: ['#1A1A1A', '#374151', '#6b7280', '#0F172A', '#1F2937', '#111827', '#FFFFFF', '#E5E7EB', '#F3F4F6']
  };

  const iconStyleOptions = [
    { value: 'circular', label: 'Circular', icon: Circle },
    { value: 'square', label: 'Quadrado', icon: Square }
  ];

  const iconAnimationOptions = [
    { value: 'none', label: 'Nenhuma', icon: Target },
    { value: 'pulse', label: 'Pulsar', icon: Zap },
    { value: 'bounce', label: 'Saltar', icon: Move3D },
    { value: 'float', label: 'Flutuar', icon: Waves },
    { value: 'spin', label: 'Girar', icon: RotateCcw },
    { value: 'ping', label: 'Ping', icon: Target },
    { value: 'wiggle', label: 'Balançar', icon: Sparkles },
    { value: 'shake', label: 'Tremer', icon: Zap },
    { value: 'glow', label: 'Brilhar', icon: Sparkles }
  ];

  return (
    <div className="space-y-6 pb-4" style={{ contain: 'layout style' }}>
      {/* Posição e Layout */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Move3D className="w-5 h-5 flex-shrink-0" />
          Posição e Layout
        </h3>
        
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Posição</Label>
            <Select
              value={styleConfig.position}
              onValueChange={(value: 'bottom-right' | 'bottom-left') => handleConfigChange('position', value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bottom-right">Inferior Direito</SelectItem>
                <SelectItem value="bottom-left">Inferior Esquerdo</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Tema</Label>
            <Select
              value={styleConfig.theme}
              onValueChange={(value: 'light' | 'dark' | 'auto') => handleConfigChange('theme', value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Automático</SelectItem>
                <SelectItem value="light">Claro</SelectItem>
                <SelectItem value="dark">Escuro</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Offset X: {styleConfig.offset.x}px</Label>
            <Slider
              value={[styleConfig.offset.x]}
              onValueChange={([value]) => handleOffsetChange('x', value)}
              max={100}
              min={10}
              step={5}
            />
          </div>

          <div className="space-y-2">
            <Label>Offset Y: {styleConfig.offset.y}px</Label>
            <Slider
              value={[styleConfig.offset.y]}
              onValueChange={([value]) => handleOffsetChange('y', value)}
              max={100}
              min={10}
              step={5}
            />
          </div>
        </div>
      </div>

      {/* Ícone e Aparência */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Circle className="w-5 h-5" />
          Ícone e Aparência
        </h3>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Estilo do Ícone</Label>
            <div className="grid grid-cols-2 gap-2">
              {iconStyleOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant={styleConfig.iconStyle === option.value ? "default" : "outline"}
                    onClick={() => handleConfigChange('iconStyle', option.value)}
                    className="h-12 flex flex-col gap-1"
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-xs">{option.label}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Tamanho do Ícone: {styleConfig.iconSize || 60}px</Label>
            <Slider
              value={[styleConfig.iconSize || 60]}
              onValueChange={([value]) => handleConfigChange('iconSize', value)}
              max={120}
              min={40}
              step={5}
              className="w-full"
            />
          </div>

          <div className="space-y-2">
            <Label>Largura da Borda: {styleConfig.borderWidth || 0}px</Label>
            <Slider
              value={[styleConfig.borderWidth || 0]}
              onValueChange={([value]) => handleConfigChange('borderWidth', value)}
              max={10}
              min={0}
              step={1}
              className="w-full"
            />
          </div>

          <div className="space-y-2">
            <Label>Arredondamento da Borda: {styleConfig.borderRadius || 0}px</Label>
            <Slider
              value={[styleConfig.borderRadius || 0]}
              onValueChange={([value]) => handleConfigChange('borderRadius', value)}
              max={50}
              min={0}
              step={1}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground">
              Aumenta o arredondamento das bordas do chatbot aberto progressivamente
            </p>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Sem Fundo do Ícone</Label>
              <p className="text-sm text-muted-foreground">Remove a cor de fundo, imagem preenche todo o espaço</p>
            </div>
            <Switch
              checked={styleConfig.backgroundTransparent || false}
              onCheckedChange={(checked) => handleConfigChange('backgroundTransparent', checked)}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Remover Sombra</Label>
              <p className="text-sm text-muted-foreground">Remove completamente a sombra do ícone</p>
            </div>
            <Switch
              checked={styleConfig.removeShadow || false}
              onCheckedChange={(checked) => handleConfigChange('removeShadow', checked)}
            />
          </div>

          <div className="space-y-2">
            <Label>Animação do Ícone</Label>
            <div className="grid grid-cols-2 gap-2">
              {iconAnimationOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant={styleConfig.iconAnimation === option.value ? "default" : "outline"}
                    onClick={() => handleConfigChange('iconAnimation', option.value)}
                    className="h-10 gap-2 text-xs"
                  >
                    <Icon className="w-3 h-3" />
                    {option.label}
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Velocidade da Animação</Label>
            <Select
              value={styleConfig.animationSpeed || 'medium'}
              onValueChange={(value: 'slow' | 'medium' | 'fast') => handleConfigChange('animationSpeed', value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="slow">Lento</SelectItem>
                <SelectItem value="medium">Médio</SelectItem>
                <SelectItem value="fast">Rápido</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Cores - Apenas as 3 essenciais */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Palette className="w-5 h-5 flex-shrink-0" />
          Cores
        </h3>

        {/* Cor do Cabeçalho */}
        <div className="space-y-3" style={{ minHeight: '120px' }}>
          <Label className="block font-medium">Cor do Cabeçalho</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={styleConfig.colors.header}
              onChange={(e) => handleColorChange('header', e.target.value)}
              className="w-10 h-10 p-0.5 rounded border border-border cursor-pointer flex-shrink-0"
            />
            <Input
              value={styleConfig.colors.header}
              onChange={(e) => handleColorChange('header', e.target.value)}
              className="flex-1 min-w-0 h-10"
            />
          </div>
          <div className="flex flex-wrap gap-1.5" style={{ minHeight: '32px' }}>
            {presetColors.header.map((presetColor) => (
              <button
                key={presetColor}
                type="button"
                className="w-7 h-7 rounded-md border-2 border-border hover:border-primary hover:scale-110 transition-all cursor-pointer flex-shrink-0"
                style={{ backgroundColor: presetColor }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleColorChange('header', presetColor);
                }}
                title={presetColor}
              />
            ))}
          </div>
        </div>

        {/* Cor do Fundo do Corpo da Mensagem */}
        <div className="space-y-3" style={{ minHeight: '120px' }}>
          <Label className="block font-medium">Cor do Fundo do Corpo</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={styleConfig.colors.messageBackground}
              onChange={(e) => handleColorChange('messageBackground', e.target.value)}
              className="w-10 h-10 p-0.5 rounded border border-border cursor-pointer flex-shrink-0"
            />
            <Input
              value={styleConfig.colors.messageBackground}
              onChange={(e) => handleColorChange('messageBackground', e.target.value)}
              className="flex-1 min-w-0 h-10"
            />
          </div>
          <div className="flex flex-wrap gap-1.5" style={{ minHeight: '32px' }}>
            {presetColors.messageBackground.map((presetColor) => (
              <button
                key={presetColor}
                type="button"
                className="w-7 h-7 rounded-md border-2 border-border hover:border-primary hover:scale-110 transition-all cursor-pointer flex-shrink-0"
                style={{ backgroundColor: presetColor }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleColorChange('messageBackground', presetColor);
                }}
                title={presetColor}
              />
            ))}
          </div>
        </div>

        {/* Cor do Texto */}
        <div className="space-y-3" style={{ minHeight: '120px' }}>
          <Label className="block font-medium">Cor do Texto</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={styleConfig.colors.text}
              onChange={(e) => handleColorChange('text', e.target.value)}
              className="w-10 h-10 p-0.5 rounded border border-border cursor-pointer flex-shrink-0"
            />
            <Input
              value={styleConfig.colors.text}
              onChange={(e) => handleColorChange('text', e.target.value)}
              className="flex-1 min-w-0 h-10"
            />
          </div>
          <div className="flex flex-wrap gap-1.5" style={{ minHeight: '32px' }}>
            {presetColors.text.map((presetColor) => (
              <button
                key={presetColor}
                type="button"
                className="w-7 h-7 rounded-md border-2 border-border hover:border-primary hover:scale-110 transition-all cursor-pointer flex-shrink-0"
                style={{ backgroundColor: presetColor }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleColorChange('text', presetColor);
                }}
                title={presetColor}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Animação de Abertura do Chatbot */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Wand2 className="w-5 h-5" />
          Animação de Abertura
        </h3>

        <div className="space-y-2">
          <Label>Estilo de Abertura</Label>
          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              variant={(styleConfig as any).openAnimation === 'scale' ? "default" : "outline"}
              onClick={() => handleConfigChange('openAnimation', 'scale')}
              className="h-10 gap-2 text-xs"
            >
              <Move3D className="w-3 h-3" />
              Escalar
            </Button>
            <Button
              type="button"
              variant={(styleConfig as any).openAnimation === 'fade' ? "default" : "outline"}
              onClick={() => handleConfigChange('openAnimation', 'fade')}
              className="h-10 gap-2 text-xs"
            >
              <Sparkles className="w-3 h-3" />
              Aparecer
            </Button>
            <Button
              type="button"
              variant={(styleConfig as any).openAnimation === 'slide' ? "default" : "outline"}
              onClick={() => handleConfigChange('openAnimation', 'slide')}
              className="h-10 gap-2 text-xs"
            >
              <Waves className="w-3 h-3" />
              Deslizar
            </Button>
          </div>
        </div>
      </div>

      {/* Preview das Configurações */}
      <div className="p-4 bg-muted/50 rounded-lg">
        <Label className="font-medium mb-2 block">Preview do Estilo</Label>
        <div className="text-xs text-muted-foreground bg-blue-50 dark:bg-blue-900/20 p-2 rounded">
          <span>Posição: {styleConfig.position}</span>
          <span className="ml-4">Ícone: {styleConfig.iconStyle}</span>
          <span className="ml-4">Tamanho: {styleConfig.iconSize || 60}px</span>
          <span className="ml-4">Animação: {styleConfig.iconAnimation} ({styleConfig.animationSpeed || 'medium'})</span>
          <span className="ml-4">Arredondamento: {styleConfig.borderRadius || 0}px</span>
          <span className="ml-4">Sombra: {styleConfig.removeShadow ? 'Removida' : 'Ativa'}</span>
          <span className="ml-4">Fundo: {styleConfig.backgroundTransparent ? 'Transparente' : 'Com cor'}</span>
        </div>
      </div>
    </div>
  );
}