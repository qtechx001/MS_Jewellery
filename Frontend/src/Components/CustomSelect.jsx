import {
  Children,
  Fragment,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState
} from "react";

function optionText(children) {
  return Children.toArray(children).map((child) => {
    if (typeof child === "string" || typeof child === "number") return String(child);
    if (isValidElement(child)) return optionText(child.props.children);
    return "";
  }).join("");
}

function collectOptions(children, inheritedDisabled = false) {
  const options = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Fragment) {
      options.push(...collectOptions(child.props.children, inheritedDisabled));
      return;
    }
    if (child.type === "optgroup") {
      options.push(...collectOptions(child.props.children, inheritedDisabled || child.props.disabled));
      return;
    }
    if (child.type !== "option") return;
    const text = optionText(child.props.label ?? child.props.children);
    options.push({
      value: String(child.props.value ?? text),
      label: child.props.children ?? child.props.label ?? text,
      text,
      disabled: inheritedDisabled || child.props.disabled
    });
  });
  return options;
}

const OUTER_LAYOUT_CLASSES = /^(?:[a-z0-9-]+:)*(?:w-|min-w-|max-w-|flex(?:-|$)|shrink(?:-|$)|grow(?:-|$)|basis-|col-span-|row-span-|order-|self-|justify-self-|place-self-|hidden$|block$|inline-flex$|inline-block$)/;

export default function CustomSelect({
  children,
  className = "",
  variant = "light",
  value,
  defaultValue,
  onChange,
  name,
  id,
  required = false,
  disabled = false,
  form,
  placeholder = "Select an option",
  searchable,
  ...buttonProps
}) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const nativeSelectRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const [uncontrolledValue, setUncontrolledValue] = useState(String(defaultValue ?? ""));
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const options = useMemo(() => collectOptions(children), [children]);
  const selectedValue = String(value ?? uncontrolledValue);
  const selectedOption = options.find((option) => option.value === selectedValue);
  const shouldSearch = searchable ?? options.length >= 6;
  const filteredOptions = options.filter((option) => (
    option.text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  ));
  const widthAndLayoutClasses = className.split(/\s+/).filter((token) => OUTER_LAYOUT_CLASSES.test(token)).join(" ");
  const wrapperClassName = `relative inline-flex min-w-0 align-middle ${widthAndLayoutClasses}`.trim();
  const triggerVariantClass = variant === "dark"
    ? "border border-white/10 bg-white/10 text-white"
    : "bg-white text-slate-700";
  const searchLabel = buttonProps["aria-label"]
    ? `Search ${buttonProps["aria-label"].toLocaleLowerCase()}`
    : "Search options";
  const listboxLabel = buttonProps["aria-label"] || "Available options";

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnOutsidePointer = (event) => {
      if (!wrapperRef.current?.contains(event.target)) {
        setIsOpen(false);
        setQuery("");
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setQuery("");
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    if (shouldSearch) searchRef.current?.focus();
    else listRef.current?.focus();
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen, shouldSearch]);

  const openMenu = () => {
    if (disabled) return;
    const selectedIndex = options.findIndex((option) => option.value === selectedValue && !option.disabled);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : options.findIndex((option) => !option.disabled));
    setQuery("");
    setIsOpen(true);
  };

  const chooseOption = (option) => {
    if (!option || option.disabled) return;
    if (value === undefined) setUncontrolledValue(option.value);
    const nativeSelect = nativeSelectRef.current;
    if (nativeSelect) {
      const valueSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
      if (!valueSetter) throw new Error("The browser does not support updating select values.");
      valueSetter.call(nativeSelect, option.value);
      nativeSelect.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setIsOpen(false);
    setQuery("");
    triggerRef.current?.focus();
  };

  const moveActiveOption = (direction) => {
    const enabledOptions = filteredOptions
      .map((option, index) => ({ option, index }))
      .filter(({ option }) => !option.disabled);
    if (!enabledOptions.length) return;
    const currentPosition = enabledOptions.findIndex(({ index }) => index === activeIndex);
    const nextPosition = currentPosition < 0
      ? 0
      : (currentPosition + direction + enabledOptions.length) % enabledOptions.length;
    setActiveIndex(enabledOptions[nextPosition].index);
  };

  const handleMenuKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      moveActiveOption(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const enabledIndex = event.key === "Home"
        ? filteredOptions.findIndex((option) => !option.disabled)
        : filteredOptions.findLastIndex((option) => !option.disabled);
      if (enabledIndex >= 0) setActiveIndex(enabledIndex);
    } else if (event.key === "Enter") {
      event.preventDefault();
      chooseOption(filteredOptions[activeIndex]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
      setQuery("");
      triggerRef.current?.focus();
    }
  };

  const openOnInvalid = (event) => {
    event.preventDefault();
    openMenu();
    triggerRef.current?.focus();
  };

  const hiddenOptionsIncludeValue = options.some((option) => option.value === selectedValue);

  return (
    <div ref={wrapperRef} className={wrapperClassName}>
      <button
        {...buttonProps}
        ref={triggerRef}
        id={selectId}
        type="button"
        role="combobox"
        aria-label={buttonProps["aria-label"]}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${selectId}-listbox`}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => (isOpen ? setIsOpen(false) : openMenu())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (!isOpen) openMenu();
            else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              moveActiveOption(event.key === "ArrowDown" ? 1 : -1);
            } else {
              chooseOption(filteredOptions[activeIndex]);
            }
          }
        }}
        className={`relative inline-flex w-full min-w-0 items-center justify-between gap-2 text-left ${triggerVariantClass} ${className}`.trim()}
      >
        <span className="min-w-0 flex-1 truncate">
          {selectedOption?.label ?? (selectedValue || placeholder)}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={`h-4 w-4 shrink-0 text-current opacity-60 transition-transform ${isOpen ? "rotate-180" : ""}`}
        >
          <path d="m5.5 7.5 4.5 4.5 4.5-4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <select
        ref={nativeSelectRef}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        name={name}
        value={selectedValue}
        required={required}
        disabled={disabled}
        form={form}
        onChange={onChange}
        onInvalid={openOnInvalid}
      >
        {!options.some((option) => option.value === "") && <option value="">{placeholder}</option>}
        {children}
        {!hiddenOptionsIncludeValue && selectedValue && <option value={selectedValue}>{selectedValue}</option>}
      </select>
      {isOpen && (
        <div className="absolute left-0 top-full z-[80] mt-1.5 w-max min-w-full max-w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 text-slate-800 shadow-xl shadow-slate-900/15">
          {shouldSearch && (
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleMenuKeyDown}
              placeholder="Search options..."
              aria-label={searchLabel}
              className="mb-1.5 min-h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
            />
          )}
          <div
            ref={listRef}
            id={`${selectId}-listbox`}
            role="listbox"
            aria-label={listboxLabel}
            aria-activedescendant={filteredOptions[activeIndex] ? `${selectId}-option-${activeIndex}` : undefined}
            tabIndex={shouldSearch ? undefined : -1}
            onKeyDown={shouldSearch ? undefined : handleMenuKeyDown}
            className="max-h-64 overflow-y-auto overscroll-contain"
          >
            {filteredOptions.length ? filteredOptions.map((option, index) => (
              <button
                key={`${option.value}-${index}`}
                id={`${selectId}-option-${index}`}
                type="button"
                role="option"
                aria-selected={option.value === selectedValue}
                aria-disabled={option.disabled || undefined}
                disabled={option.disabled}
                onMouseMove={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseOption(option)}
                className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-sm transition ${
                  option.value === selectedValue
                    ? "bg-sky-50 font-semibold text-sky-900"
                    : index === activeIndex
                      ? "bg-slate-100 text-slate-900"
                      : "text-slate-700 hover:bg-slate-50"
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                <span className="min-w-0 flex-1 whitespace-normal">{option.label}</span>
                {option.value === selectedValue && (
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="ml-2 h-4 w-4 shrink-0 text-sky-700">
                    <path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            )) : (
              <p className="px-3 py-2 text-sm text-slate-500">No matching options.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
