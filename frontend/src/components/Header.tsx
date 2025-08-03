import React, { useState } from 'react';
import { Shield, Brain, Zap, Menu, X, HelpCircle } from 'lucide-react';

interface HeaderProps {
  onHistory?: () => void;
  onHelp?: () => void;
}

const Header: React.FC<HeaderProps> = ({ onHistory, onHelp }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleHistory = () => {
    if (onHistory) {
      onHistory();
    } else {
      alert('Функция истории будет добавлена в следующей версии');
    }
  };

  const handleHelp = () => {
    if (onHelp) {
      onHelp();
    } else {
      alert('Функция справки будет добавлена в следующей версии');
    }
  };

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  return (
    <header className="bg-white shadow-lg border-b border-gray-200 sticky top-0 z-50 transition-colors duration-200">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          {/* Логотип и название */}
          <div className="flex items-center space-x-3">
            <div className="relative">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-lg flex items-center justify-center shadow-lg">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
            </div>
            <div className="hidden sm:block">
              <h1 className="text-xl font-bold heading-gradient">
                Номан
              </h1>
              <p className="text-xs text-gray-600 flex items-center space-x-1">
                <Brain className="w-3 h-3" />
                <span>Выявляем скрытые техники влияния в текстах</span>
              </p>
            </div>
            <div className="sm:hidden">
              <h1 className="text-lg font-bold bg-gradient-to-r from-blue-600 to-indigo-700 bg-clip-text text-transparent">
                Номан
              </h1>
            </div>
          </div>

          {/* Действия - десктоп */}
          <div className="hidden md:flex items-center space-x-3">
            <button
              onClick={handleHistory}
              className="btn-modern btn-secondary flex items-center space-x-1.5 px-3 py-1.5"
            >
              <Zap className="w-3.5 h-3.5" />
              <span className="text-xs font-medium">История</span>
            </button>
            <button
              onClick={handleHelp}
              className="btn-modern btn-secondary flex items-center space-x-1.5 px-3 py-1.5"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="text-xs font-medium">Справка</span>
            </button>
          </div>

          {/* Мобильное меню */}
          <div className="md:hidden">
            <div className="flex items-center space-x-2">
              <button
                onClick={toggleMobileMenu}
                className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
              >
              {isMobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
              </button>
            </div>
          </div>
        </div>

        {/* Мобильное меню */}
        {isMobileMenuOpen && (
          <div className="md:hidden mt-4 pb-4 border-t border-gray-200">
            <div className="flex flex-col space-y-2 pt-4">
              <button
                onClick={handleHistory}
                className="btn-modern btn-secondary flex items-center space-x-2 w-full justify-start"
              >
                <Zap className="w-4 h-4" />
                <span className="text-sm font-medium">История</span>
              </button>
              <button
                onClick={handleHelp}
                className="btn-modern btn-secondary flex items-center space-x-2 w-full justify-start"
              >
                <HelpCircle className="w-4 h-4" />
                <span className="text-sm font-medium">Справка</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header; 