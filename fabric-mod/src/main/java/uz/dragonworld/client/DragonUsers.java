package uz.dragonworld.client;

import com.google.gson.JsonElement;
import com.google.gson.JsonParser;
import net.minecraft.text.Style;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/** DragonLauncher ishlatayotganlar ro'yxati va nick oldidagi logo. */
public final class DragonUsers {
    private static final String URL = "https://uqicnfcpjmuupjdidyts.supabase.co/rest/v1/rpc/dragon_players";
    private static final String KEY = "sb_publishable_BFn5jJBgR_3uV9cvRSbiXw_KrjAy3-7"; // ochiq kalit
    private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    private static volatile Set<String> users = Set.of();
    private static long nextFetch;

    public static void tick() {
        long now = System.currentTimeMillis();
        if (now < nextFetch) return;
        nextFetch = now + 30_000;
        HttpRequest request = HttpRequest.newBuilder(URI.create(URL))
                .timeout(Duration.ofSeconds(10))
                .header("apikey", KEY)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{}"))
                .build();
        HTTP.sendAsync(request, HttpResponse.BodyHandlers.ofString()).thenAccept(response -> {
            if (response.statusCode() != 200) return;
            Set<String> found = new HashSet<>();
            for (JsonElement name : JsonParser.parseString(response.body()).getAsJsonArray()) {
                found.add(name.getAsString());
            }
            users = found;
        });
    }

    public static Text decorate(String name, Text original, boolean self) {
        if (!self && !users.contains(name.toLowerCase(Locale.ROOT))) return original;
        Style icon = Style.EMPTY.withFont(Identifier.tryParse("dragonworld_client:icon")).withColor(0xFFFFFF);
        return Text.empty()
                .append(Text.literal("\ue000").setStyle(icon))
                .append(" ")
                .append(original);
    }
}
