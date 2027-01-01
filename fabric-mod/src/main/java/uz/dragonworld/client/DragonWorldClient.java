package uz.dragonworld.client;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.gui.screen.TitleScreen;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import org.lwjgl.glfw.GLFW;
import uz.dragonworld.client.hud.HudOverlay;
import uz.dragonworld.client.ui.DWTitleScreen;
import uz.dragonworld.client.ui.ModMenuScreen;

import java.nio.file.Files;
import java.nio.file.Path;

public class DragonWorldClient implements ClientModInitializer {
    public static final String MAIN_SERVER_NAME = "DragonWorld [RASMIY]";
    public static final String MAIN_SERVER_IP = "dragonworld.uz";

    public static boolean showFps = true;
    public static boolean showKeystrokes = true;
    public static boolean showCps = true;
    public static boolean showPing = true;
    public static boolean showCoords = true;

    private static KeyBinding openMenuKey;
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

    public static Path getConfigPath() {
        return Path.of(System.getProperty("user.home"), ".dragonworld-launcher", "config", "dragonworld-client.json");
    }

    @Override
    public void onInitializeClient() {
        loadConfig();

        openMenuKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.dragonworld.mod_menu",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_RIGHT_SHIFT,
                "category.dragonworld.client"
        ));

        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            while (openMenuKey.wasPressed()) {
                if (client.currentScreen instanceof ModMenuScreen) {
                    client.setScreen(null);
                } else {
                    client.setScreen(new ModMenuScreen());
                }
            }
            HudOverlay.tickMouse(client);
            DragonUsers.tick();
            // Standart bosh menyuni DragonWorld menyusiga almashtirish
            if (client.currentScreen != null && client.currentScreen.getClass() == TitleScreen.class) {
                client.setScreen(new DWTitleScreen());
            }
        });

        HudRenderCallback.EVENT.register((ctx, tick) -> HudOverlay.render(ctx));
    }

    public static void loadConfig() {
        try {
            Path configPath = getConfigPath();
            if (!Files.exists(configPath)) return;
            JsonObject root = JsonParser.parseString(Files.readString(configPath)).getAsJsonObject();
            if (root.has("hud")) {
                JsonObject hud = root.getAsJsonObject("hud");
                if (hud.has("fps")) showFps = hud.get("fps").getAsBoolean();
                if (hud.has("keystrokes")) showKeystrokes = hud.get("keystrokes").getAsBoolean();
                if (hud.has("cps")) showCps = hud.get("cps").getAsBoolean();
                if (hud.has("ping")) showPing = hud.get("ping").getAsBoolean();
                if (hud.has("coords")) showCoords = hud.get("coords").getAsBoolean();
            }
        } catch (Exception ignored) {
        }
    }

    public static void saveConfig() {
        try {
            Path configPath = getConfigPath();
            Files.createDirectories(configPath.getParent());

            JsonObject root = Files.exists(configPath)
                    ? JsonParser.parseString(Files.readString(configPath)).getAsJsonObject()
                    : new JsonObject();

            JsonObject hud = root.has("hud") ? root.getAsJsonObject("hud") : new JsonObject();
            hud.addProperty("fps", showFps);
            hud.addProperty("keystrokes", showKeystrokes);
            hud.addProperty("cps", showCps);
            hud.addProperty("ping", showPing);
            hud.addProperty("coords", showCoords);
            root.add("hud", hud);

            Files.writeString(configPath, GSON.toJson(root));
        } catch (Exception ignored) {
        }
    }
}
