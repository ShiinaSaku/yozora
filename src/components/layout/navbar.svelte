<script lang="ts">
  import { onMount } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Calendar03Icon,
    Compass01Icon,
    Layers01Icon,
    Megaphone01Icon,
    Menu01Icon,
    RadioIcon,
    Search01Icon,
    UserIcon,
    Video02Icon,
  } from "@hugeicons/core-free-icons"
  import BrandLogo from "@/components/layout/brand-logo.svelte"
  import ThemeSegmentedToggle from "@/components/layout/theme-segmented-toggle.svelte"
  import ThemeToggle from "@/components/layout/theme-toggle.svelte"
  import { Button } from "@/lib/components/ui/button"
  import * as DropdownMenu from "@/lib/components/ui/dropdown-menu"
  import { navigate } from "astro:transitions/client"
  import { Link } from "@/lib/components/ui/link"
  import { Separator } from "@/lib/components/ui/separator"
  import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
  } from "@/lib/components/ui/sheet"
  import {
    authStore,
    openSignIn,
    openSignUp,
    signOut,
    userStore,
  } from "@/lib/auth-client"
  import {
    segmentedControlItemVariants,
    segmentedControlRootClassName,
  } from "@/lib/segmented-control"
  import { cn } from "@/lib/utils"

  const navLinks = [
    {
      href: "/",
      label: "Explore",
      icon: Compass01Icon,
      description: "Spotlight anime, top community favorites & editors picks",
    },
    {
      href: "/seasonal",
      label: "Seasonal",
      icon: Calendar03Icon,
      description: "Seasonal lineups, release charts & upcoming premieres",
    },
    {
      href: "/airing",
      label: "Airing",
      icon: RadioIcon,
      description: "Live episode countdown timers and airing schedule",
    },
    {
      href: "/library",
      label: "Library",
      icon: Layers01Icon,
      auth: true,
      description: "Personal watchlist tracker, episode progress and ratings",
    },
  ]

  const navItemClassName = segmentedControlItemVariants({
    size: "default",
    state: "current",
  })

  let pathname = $state("/")

  /** `/seasonal/fall-2026` keeps its parent nav item highlighted. */
  function isActive(href: string): boolean {
    return href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`)
  }
  let searchOpen = $state(false)
  let searchDialogPromise = $state.raw<Promise<
    typeof import("./search-dialog.svelte").default
  > | null>(null)
  let mobileMenuOpen = $state(false)

  function ensureSearchDialog() {
    searchDialogPromise ??= import("./search-dialog.svelte").then(
      (mod) => mod.default
    )
  }

  function openSearch() {
    ensureSearchDialog()
    searchOpen = true
  }
  let isVisible = $state(true)
  let lastScrollY = 0

  function handleWindowScroll() {
    const currentScrollY = window.scrollY
    if (currentScrollY <= 60) {
      isVisible = true
    } else if (currentScrollY > lastScrollY + 8) {
      isVisible = false
    } else if (currentScrollY < lastScrollY - 8) {
      isVisible = true
    }
    lastScrollY = currentScrollY
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      ensureSearchDialog()
      searchOpen = !searchOpen
    } else if (
      event.key === "Escape" &&
      searchOpen &&
      !document.getElementById("global-command-search")
    ) {
      // Escape also cancels a search whose dialog chunk hasn't loaded yet.
      searchOpen = false
    }
  }

  const signedIn = $derived(Boolean($authStore.userId || $userStore))
  // Always the Yozora handle; `/u/me` resolves the real handle per request
  // and falls back to settings when the profile is private.
  const userProfileUrl = "/u/me"

  const accountName = $derived($userStore?.name || "Your account")
  const accountEmail = $derived($userStore?.email ?? "")
  const accountInitials = $derived(
    (accountName || "U")
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase()
  )

  onMount(() => {
    pathname = window.location.pathname

    const updatePathname = () => {
      pathname = window.location.pathname
      mobileMenuOpen = false
    }

    document.addEventListener("astro:page-load", updatePathname)

    return () => {
      document.removeEventListener("astro:page-load", updatePathname)
    }
  })
</script>

{#snippet mobileSheet()}
  <Sheet bind:open={mobileMenuOpen}>
    <SheetContent side="left" class="w-72 sm:w-80">
      <div class="flex flex-col gap-6 p-6">
        <SheetHeader class="text-left">
          <div class="flex items-center gap-3">
            <BrandLogo class="size-8" />
            <span
              class="text-base leading-none font-black tracking-tight text-foreground"
            >
              Yozora
            </span>
          </div>
          <SheetTitle class="sr-only">Navigation Menu</SheetTitle>
          <SheetDescription class="sr-only">
            Navigate through Yozora anime showcase, charts, soundtracks, and
            personal library.
          </SheetDescription>
        </SheetHeader>

        <nav aria-label="Sidebar mobile navigation" class="flex flex-col gap-2">
          <div
            class="px-2 text-xs font-bold tracking-wider text-muted-foreground/70 uppercase"
          >
            Discover
          </div>
          {#each navLinks as link (link.href)}
            {#if !link.auth || signedIn}
              <Link
                href={link.href}
                onclick={() => (mobileMenuOpen = false)}
                variant={isActive(link.href) ? "nav-link-active" : "nav-link"}
              >
                <HugeiconsIcon
                  icon={link.icon}
                  size={18}
                  strokeWidth={2}
                  data-icon="inline-start"
                  aria-hidden="true"
                />
                <span>{link.label}</span>
              </Link>
            {/if}
          {/each}

          <div
            class="px-2 pt-3 text-xs font-bold tracking-wider text-muted-foreground/70 uppercase"
          >
            Platform
          </div>
          <Link
            href="/radio"
            onclick={() => (mobileMenuOpen = false)}
            variant={isActive("/radio") ? "nav-link-active" : "nav-link"}
          >
            <HugeiconsIcon
              icon={Video02Icon}
              size={18}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden="true"
            />
            <span>Theme Radio</span>
          </Link>
          <Link
            href="/updates"
            onclick={() => (mobileMenuOpen = false)}
            variant={isActive("/updates") ? "nav-link-active" : "nav-link"}
          >
            <HugeiconsIcon
              icon={Megaphone01Icon}
              size={18}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden="true"
            />
            <span>Updates</span>
          </Link>
          <Link
            href="/about"
            onclick={() => (mobileMenuOpen = false)}
            variant={isActive("/about") ? "nav-link-active" : "nav-link"}
          >
            <HugeiconsIcon
              icon={Video02Icon}
              size={18}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden="true"
            />
            <span>About Yozora</span>
          </Link>

          <Button
            variant="ghost"
            class="justify-start gap-3 px-3 font-semibold text-muted-foreground hover:text-foreground"
            onclick={() => {
              mobileMenuOpen = false
              openSearch()
            }}
          >
            <HugeiconsIcon
              icon={Search01Icon}
              size={18}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden="true"
            />
            <span>Search Anime</span>
          </Button>

          <Separator class="my-2 bg-border/50" />

          <div class="flex flex-col gap-2 px-2">
            <span
              class="text-xs font-bold tracking-wider text-muted-foreground/70 uppercase"
            >
              Appearance
            </span>
            <ThemeSegmentedToggle />
          </div>

          {#if signedIn}
            <Link
              href="/settings/profile"
              onclick={() => (mobileMenuOpen = false)}
              variant="nav-link"
            >
              <HugeiconsIcon
                icon={UserIcon}
                size={18}
                strokeWidth={2}
                data-icon="inline-start"
                aria-hidden="true"
              />
              <span>Profile Settings</span>
            </Link>
          {:else}
            <div
              class="mt-4 flex flex-col gap-3 rounded-2xl border border-border/50 bg-muted/30 p-4"
            >
              <p class="text-xs leading-relaxed text-muted-foreground">
                Sign in to track your watchlist, rate anime, and build custom
                collections.
              </p>
              <div class="flex flex-col gap-2">
                <Button
                  size="sm"
                  class="min-h-11 w-full"
                  onclick={() => {
                    mobileMenuOpen = false
                    openSignIn()
                  }}
                >
                  Sign In
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  class="min-h-11 w-full"
                  onclick={() => {
                    mobileMenuOpen = false
                    openSignUp()
                  }}
                >
                  Sign Up
                </Button>
              </div>
            </div>
          {/if}
        </nav>
      </div>
    </SheetContent>
  </Sheet>
{/snippet}

{#snippet desktopMenu()}
  <nav aria-label="Main navigation" class="hidden items-center lg:flex">
    <div class={segmentedControlRootClassName}>
      <Link
        href="/"
        aria-current={isActive("/") ? "page" : undefined}
        class={navItemClassName}
      >
        <HugeiconsIcon
          icon={Compass01Icon}
          size={14}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden="true"
        />
        <span>Explore</span>
      </Link>

      <Link
        href="/seasonal"
        aria-current={isActive("/seasonal") ? "page" : undefined}
        class={navItemClassName}
      >
        <HugeiconsIcon
          icon={Calendar03Icon}
          size={14}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden="true"
        />
        <span>Seasonal</span>
      </Link>

      <Link
        href="/airing"
        aria-current={isActive("/airing") ? "page" : undefined}
        class={navItemClassName}
      >
        <HugeiconsIcon
          icon={RadioIcon}
          size={14}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden="true"
        />
        <span>Airing</span>
      </Link>

      <Link
        href="/radio"
        aria-current={isActive("/radio") ? "page" : undefined}
        class={navItemClassName}
      >
        <HugeiconsIcon
          icon={Video02Icon}
          size={14}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden="true"
        />
        <span>Theme Radio</span>
      </Link>

      <Link
        href="/updates"
        aria-current={isActive("/updates") ? "page" : undefined}
        class={navItemClassName}
      >
        <HugeiconsIcon
          icon={Megaphone01Icon}
          size={14}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden="true"
        />
        <span>Updates</span>
      </Link>

      {#if signedIn}
        <Link
          href="/library"
          aria-current={isActive("/library") ? "page" : undefined}
          class={navItemClassName}
        >
          <HugeiconsIcon
            icon={Layers01Icon}
            size={14}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden="true"
          />
          <span>Library</span>
        </Link>
      {/if}
    </div>
  </nav>
{/snippet}

{#snippet authControls()}
  {#if signedIn}
    <div class="flex items-center gap-2">
      <div class="hidden sm:block">
        <Link
          href={userProfileUrl}
          variant="pill"
          aria-label="My Profile"
          title="My Profile"
        >
          <HugeiconsIcon
            icon={UserIcon}
            size={14}
            strokeWidth={2.2}
            class="text-primary"
            aria-hidden="true"
          />
          <span>My Profile</span>
        </Link>
      </div>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          {#snippet child({ props })}
            <button
              {...props}
              class="flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-muted text-[11px] font-bold text-foreground transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              aria-label="Account menu"
            >
              {#if $userStore?.image}
                <img
                  src={$userStore.image}
                  alt=""
                  class="size-full object-cover"
                />
              {:else}
                {accountInitials}
              {/if}
            </button>
          {/snippet}
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end" class="w-56">
          <DropdownMenu.Label class="flex min-w-0 flex-col gap-0.5">
            <span
              class="min-w-0 truncate text-sm font-semibold text-foreground"
            >
              {accountName}
            </span>
            <span
              class="min-w-0 truncate text-xs font-normal text-muted-foreground"
            >
              {accountEmail}
            </span>
          </DropdownMenu.Label>
          <DropdownMenu.Separator />
          <DropdownMenu.Item onSelect={() => void navigate("/u/me")}>
            My profile
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => void navigate("/library")}>
            My library
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => void navigate("/settings/profile")}
          >
            Settings
          </DropdownMenu.Item>
          <DropdownMenu.Separator />
          <DropdownMenu.Item onSelect={() => void signOut()}>
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
  {:else}
    <div class="flex items-center gap-1 sm:gap-2">
      <Button
        variant="ghost"
        size="sm"
        class="w-18 px-1 max-sm:min-h-11 sm:px-2.5"
        onclick={() => openSignIn()}
      >
        Sign In
      </Button>
      <Button
        size="sm"
        class="w-18 px-1 max-sm:min-h-11 sm:px-2"
        onclick={() => openSignUp()}
      >
        Sign Up
      </Button>
    </div>
  {/if}
{/snippet}

{#snippet mobileBottomBar()}
  <nav
    aria-label="Mobile navigation"
    class={cn(
      "pb-safe fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border/40 bg-background/80 px-2 pt-1.5 shadow-2xl backdrop-blur-xl transition-transform duration-300 ease-out will-change-transform lg:hidden",
      !isVisible && "translate-y-full"
    )}
  >
    {#each navLinks as link (link.href)}
      {#if !link.auth || signedIn}
        {@const linkActive = isActive(link.href)}
        <Link href={link.href} variant="nav-icon">
          <div
            class={`flex size-7 items-center justify-center rounded-lg ${linkActive ? "text-primary" : ""}`}
          >
            <HugeiconsIcon
              icon={link.icon}
              size={19}
              strokeWidth={linkActive ? 2.5 : 2}
              class={linkActive ? "text-primary" : ""}
              aria-hidden="true"
            />
          </div>
          <span
            class={cn(
              "mt-0.5 text-xs leading-none",
              linkActive ? "font-bold text-primary" : "text-muted-foreground"
            )}
          >
            {link.label}
          </span>
        </Link>
      {/if}
    {/each}

    <button
      type="button"
      onclick={() => openSearch()}
      aria-label="Search anime"
      class="interactive-press flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center rounded-xl px-0.5 py-1 text-muted-foreground hover:text-foreground"
    >
      <div class="flex size-7 items-center justify-center rounded-lg">
        <HugeiconsIcon
          icon={Search01Icon}
          size={19}
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>
      <span class="mt-0.5 text-xs leading-none">Search</span>
    </button>
  </nav>
{/snippet}

<svelte:window onscroll={handleWindowScroll} onkeydown={handleWindowKeydown} />

<header
  class={cn(
    "glass-surface sticky top-0 z-40 w-full border-b border-border/40 transition-transform duration-300 ease-out will-change-transform",
    !isVisible && "-translate-y-full shadow-none"
  )}
>
  <div
    class="container mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6"
  >
    <div class="flex min-w-0 items-center gap-2 sm:gap-5 lg:gap-8">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Open navigation menu"
        class="size-9 rounded-xl lg:hidden"
        onclick={() => (mobileMenuOpen = true)}
      >
        <HugeiconsIcon
          icon={Menu01Icon}
          size={20}
          strokeWidth={2}
          aria-hidden="true"
        />
      </Button>

      <Link href="/" variant="brand" aria-label="Yozora home">
        <BrandLogo
          priority
          class="size-9 transition-transform duration-200 group-hover:scale-105"
        />
        <span
          class="hidden font-heading text-lg leading-none font-bold tracking-tight text-foreground sm:inline-block"
        >
          Yozora
        </span>
      </Link>

      {@render desktopMenu()}
    </div>

    <div class="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
      <Button
        variant="nav-search"
        size="nav-search"
        onclick={() => openSearch()}
        aria-label="Search anime and characters (Press Command K)"
      >
        <div class="flex min-w-0 items-center gap-2">
          <HugeiconsIcon
            icon={Search01Icon}
            size={16}
            strokeWidth={2}
            class="shrink-0"
            aria-hidden="true"
          />
          <span class="hidden truncate text-xs font-normal sm:inline-block">
            Search anime…
          </span>
        </div>
        <kbd
          class="pointer-events-none hidden h-5 shrink-0 items-center gap-0.5 rounded border border-border/80 bg-muted px-1.5 font-mono text-xs font-medium text-muted-foreground opacity-90 select-none sm:flex"
        >
          <span>⌘</span>K
        </kbd>
      </Button>

      <ThemeToggle />

      {@render authControls()}
    </div>
  </div>
</header>

{@render mobileBottomBar()}
{@render mobileSheet()}

{#if searchDialogPromise}
  {#await searchDialogPromise then SearchDialog}
    <SearchDialog bind:open={searchOpen} />
  {/await}
{/if}
