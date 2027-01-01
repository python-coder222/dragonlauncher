package uz.dragonworld.client.ui;

import net.fabricmc.loader.api.FabricLoader;
import net.fabricmc.loader.api.ModContainer;
import net.fabricmc.loader.api.metadata.ModDependency;
import net.fabricmc.loader.api.metadata.ModOrigin;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.text.Text;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/** O'rnatilgan modlar ro'yxati (Modrinth'dan yuklanganlari ham). */
public class ModsScreen extends Screen {
    private static final int W = 340, H = 220, PER_PAGE = 8;
    private static final Set<String> HIDDEN = Set.of("minecraft", "java", "fabricloader", "mixinextras");
    private final Screen parent;
    private final List<String[]> mods = new ArrayList<>();
    private int page;

    // Launcher keyingi ishga tushirishda shu ro'yxatdagi jar'larni o'chiradi
    private final Path list = FabricLoader.getInstance().getConfigDir().resolve("dragonworld-disabled.txt");
    private final Set<String> disabled = new LinkedHashSet<>();

    public ModsScreen(Screen parent) {
        super(Text.literal("Modlar"));
        this.parent = parent;
        try {
            disabled.addAll(Files.readAllLines(list));
        } catch (Exception ignored) {
        }
        Set<String> needed = new HashSet<>();
        for (ModContainer mod : FabricLoader.getInstance().getAllMods()) {
            for (var dep : mod.getMetadata().getDependencies()) {
                if (dep.getKind() == ModDependency.Kind.DEPENDS) needed.add(dep.getModId());
            }
        }
        Set<String> seen = new HashSet<>();
        for (ModContainer mod : FabricLoader.getInstance().getAllMods()) {
            var meta = mod.getMetadata();
            String id = meta.getId();
            if (mod.getContainingMod().isPresent() || HIDDEN.contains(id)) continue;
            String file = "";
            if (mod.getOrigin().getKind() == ModOrigin.Kind.PATH) {
                file = mod.getOrigin().getPaths().get(0).getFileName().toString();
            }
            // Boshqa modga kerak kutubxonani o'chirsa o'yin ochilmaydi
            boolean locked = !file.endsWith(".jar") || id.equals("dragonworld_client")
                    || id.equals("fabric-api") || needed.contains(id);
            seen.add(file);
            mods.add(new String[]{meta.getName(), meta.getVersion().getFriendlyString(), locked ? "" : file});
        }
        for (String file : disabled) {
            if (!seen.contains(file)) mods.add(new String[]{file, "o'chirilgan", file});
        }
        mods.sort((a, b) -> a[0].compareToIgnoreCase(b[0]));
    }

    @Override
    public boolean mouseClicked(double mx, double my, int button) {
        int x = (width - W) / 2, y = (height - H) / 2;
        for (int i = 0; i < PER_PAGE && page * PER_PAGE + i < mods.size(); i++) {
            String file = mods.get(page * PER_PAGE + i)[2];
            int cx = x + 12 + (i % 2) * 161, cy = y + 30 + (i / 2) * 31;
            if (button == 0 && !file.isEmpty() && mx >= cx && mx < cx + 155 && my >= cy && my < cy + 28) {
                if (!disabled.remove(file)) disabled.add(file);
                try {
                    Files.write(list, disabled);
                } catch (Exception ignored) {
                }
                return true;
            }
        }
        return super.mouseClicked(mx, my, button);
    }

    private int pages() {
        return Math.max(1, (mods.size() + PER_PAGE - 1) / PER_PAGE);
    }

    @Override
    protected void init() {
        int x = (width - W) / 2, y = (height - H) / 2 + H - 30;
        addDrawableChild(new DWButton(x + 16, y, 40, 22, "<", false,
                () -> page = (page + pages() - 1) % pages()));
        addDrawableChild(new DWButton(x + 110, y, 120, 22, "Orqaga", true, this::close));
        addDrawableChild(new DWButton(x + W - 56, y, 40, 22, ">", false,
                () -> page = (page + 1) % pages()));
    }

    @Override
    public void renderBackground(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.renderBackground(ctx, mouseX, mouseY, delta);
        int x = (width - W) / 2, y = (height - H) / 2;
        DWStyle.rounded(ctx, x - 1, y - 1, W + 2, H + 2, 0xFF5B3FA8);
        DWStyle.rounded(ctx, x, y, W, H, 0xF5100C1F);
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        int x = (width - W) / 2, y = (height - H) / 2;
        ctx.drawCenteredTextWithShadow(textRenderer, "§7O'zgarish o'yinni qayta ochganda ishlaydi",
                width / 2, y + H - 42, 0xFFFFFFFF);
        ctx.drawCenteredTextWithShadow(textRenderer,
                "§d§lModlar §f(" + mods.size() + ")  §7" + (page + 1) + "/" + pages(), width / 2, y + 12, 0xFFFFFFFF);
        for (int i = 0; i < PER_PAGE && page * PER_PAGE + i < mods.size(); i++) {
            String[] mod = mods.get(page * PER_PAGE + i);
            int cx = x + 12 + (i % 2) * 161, cy = y + 30 + (i / 2) * 31;
            DWStyle.rounded(ctx, cx, cy, 155, 28, 0xFF211A3D);
            ctx.drawTextWithShadow(textRenderer, textRenderer.trimToWidth(mod[0], 141), cx + 7, cy + 5, 0xFFFFFFFF);
            ctx.drawTextWithShadow(textRenderer, textRenderer.trimToWidth(mod[1], 100), cx + 7, cy + 16, 0xFF8B86A3);
            if (!mod[2].isEmpty()) {
                boolean off = disabled.contains(mod[2]);
                ctx.drawTextWithShadow(textRenderer, off ? "§cO'CHIQ" : "§aYOQIQ", cx + 112, cy + 16, 0xFFFFFFFF);
            }
        }
    }

    @Override
    public void close() {
        client.setScreen(parent);
    }

    @Override
    public boolean shouldPause() {
        return false;
    }
}
