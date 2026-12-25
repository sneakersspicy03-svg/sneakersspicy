import React from 'react';
import { BrandStock, Product, Section, SportwearCategory } from '../types';
import Hero from './Hero';
import ProductCard from './ProductCard';
import Socks from './Socks';
import Sportwear from './Sportwear';

type DevProductType = 'shoes' | 'sportwear' | 'socks';

interface WebStorefrontProps {
  products: Product[];
  filteredProducts: Product[];
  sections: Section[];
  tennisBrands: BrandStock[];
  socksBrands: BrandStock[];
  sportwearCategories: SportwearCategory[];
  activeBrand: BrandStock | null;
  selectedCategory: string | null;
  selectedBrand: string | null;
  isFilteringActive: boolean;
  isDevMode: boolean;
  onSelectTennisBrand: (brand: BrandStock) => void;
  onSelectSportwearCategory: (brand: string, bannerId?: string) => void;
  onSelectSockBrand: (brand: string, bannerId?: string) => void;
  onSelectSize: (brand: string, size: number | string, category?: string, bannerId?: string) => void;
  onQuickAdd: (brand: string, type: DevProductType) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: number | string) => void;
  onResetFilters: () => void;
}

const WebStorefront: React.FC<WebStorefrontProps> = ({
  products,
  filteredProducts,
  sections,
  tennisBrands,
  socksBrands,
  sportwearCategories,
  activeBrand,
  selectedCategory,
  selectedBrand,
  isFilteringActive,
  isDevMode,
  onSelectTennisBrand,
  onSelectSportwearCategory,
  onSelectSockBrand,
  onSelectSize,
  onQuickAdd,
  onSelectProduct,
  onAddToCart,
  onResetFilters
}) => {
  const nonShoeSockSections = sections.filter(section => {
    const name = section.name.toLowerCase();
    return !name.includes('calzado') && !name.includes('tenis') && !name.includes('shoes') && !name.includes('media') && !name.includes('socks');
  });
  const hasSportwearSection = nonShoeSockSections.length > 0;

  const renderSection = (section: Section) => {
    const sectionName = section.name.toLowerCase();

    if (sectionName.includes('calzado') || sectionName.includes('tenis') || sectionName.includes('shoes')) {
      return (
        <Hero
          key={section.id}
          title={section.name}
          subtitle={section.subtitle}
          brands={tennisBrands}
          products={products}
          onBrandSelect={onSelectTennisBrand}
          activeBrand={activeBrand}
          isDevMode={isDevMode}
          onQuickAdd={brand => onQuickAdd(brand, 'shoes')}
          onSelectSize={(brand, size, category, bannerId) => onSelectSize(brand, size, category || 'Calzado', bannerId)}
        />
      );
    }

    if (sectionName.includes('media') || sectionName.includes('socks')) {
      return (
        <Socks
          key={section.id}
          title={section.name}
          subtitle={section.subtitle}
          brands={socksBrands}
          products={products}
          onBrandSelect={onSelectSockBrand}
          onSelectSize={onSelectSize}
          isDevMode={isDevMode}
          onQuickAdd={brand => onQuickAdd(brand, 'socks')}
        />
      );
    }

    const sectionCategories = sportwearCategories.filter(category =>
      category.sectionId === section.id ||
      category.name === section.name ||
      category.category === section.name ||
      sectionName.includes('sportwear') ||
      sectionName.includes('sportware') ||
      sectionName.includes('ropa') ||
      sectionName.includes('prenda') ||
      sectionName.includes('textil') ||
      sectionName.includes('apparel') ||
      nonShoeSockSections.length <= 1
    );

    return (
      <Sportwear
        key={section.id}
        title={section.name}
        subtitle={section.subtitle}
        categories={sectionCategories.length > 0 ? sectionCategories : sportwearCategories}
        products={products}
        onCategorySelect={(brand, _category, bannerId) => onSelectSportwearCategory(brand, bannerId)}
        onSelectSize={onSelectSize}
        isDevMode={isDevMode}
        onQuickAdd={brand => onQuickAdd(brand, 'sportwear')}
      />
    );
  };

  return (
    <>
      {sections.length > 0 ? (
        sections.map(renderSection)
      ) : (
        <>
          <Hero
            brands={tennisBrands}
            products={products}
            onBrandSelect={onSelectTennisBrand}
            activeBrand={activeBrand}
            isDevMode={isDevMode}
            onQuickAdd={brand => onQuickAdd(brand, 'shoes')}
            onSelectSize={(brand, size, categoryName, bannerId) => onSelectSize(brand, size, categoryName || 'Calzado', bannerId)}
          />
          <Sportwear
            categories={sportwearCategories}
            products={products}
            onCategorySelect={(brand, _category, bannerId) => onSelectSportwearCategory(brand, bannerId)}
            onSelectSize={onSelectSize}
            onQuickAdd={brand => onQuickAdd(brand, 'sportwear')}
            isDevMode={isDevMode}
          />
          <Socks
            brands={socksBrands}
            products={products}
            onBrandSelect={onSelectSockBrand}
            onSelectSize={onSelectSize}
            onQuickAdd={brand => onQuickAdd(brand, 'socks')}
            isDevMode={isDevMode}
          />
        </>
      )}

      {sections.length > 0 && !hasSportwearSection && sportwearCategories.length > 0 && (
        <Sportwear
          title="Sportwear"
          subtitle="Performance Collection"
          categories={sportwearCategories}
          products={products}
          onCategorySelect={(brand, _category, bannerId) => onSelectSportwearCategory(brand, bannerId)}
          onSelectSize={onSelectSize}
          onQuickAdd={brand => onQuickAdd(brand, 'sportwear')}
          isDevMode={isDevMode}
        />
      )}

      <section id="explore-grid" className="w-full max-w-[1600px] mx-auto px-4 md:px-20 py-24 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
          <h2 className="text-4xl md:text-7xl font-[1000] italic uppercase tracking-tighter leading-none">
            {selectedCategory || selectedBrand || 'Explorar Todo'}
          </h2>
          {isFilteringActive && (
            <button onClick={onResetFilters} className="text-[10px] font-black uppercase text-zinc-500 hover:text-white border-b border-zinc-800">
              Limpiar Filtros
            </button>
          )}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="text-center py-16 text-zinc-400">No encontramos productos para estos filtros.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {filteredProducts.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                onClick={() => onSelectProduct(product)}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
};

export default WebStorefront;