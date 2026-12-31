package uz.dragonworld.client.mixin;

import net.minecraft.client.gui.screen.multiplayer.MultiplayerScreen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.client.network.ServerInfo;
import net.minecraft.client.option.ServerList;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import uz.dragonworld.client.DragonWorldClient;

/**
 * Pins dragonworld.uz at index 0 of the Multiplayer server list
 * and prevents players from editing or deleting it.
 */
@Mixin(MultiplayerScreen.class)
public class MultiplayerScreenMixin {
    @Shadow private ServerList serverList;
    @Shadow private ButtonWidget buttonEdit;
    @Shadow private ButtonWidget buttonDelete;

    @Inject(method = "init", at = @At("TAIL"))
    private void dragonworld$pinMainServer(CallbackInfo ci) {
        if (this.serverList == null) return;

        boolean found = false;
        for (int i = 0; i < this.serverList.size(); i++) {
            ServerInfo info = this.serverList.get(i);
            if (DragonWorldClient.MAIN_SERVER_IP.equalsIgnoreCase(info.address)) {
                if (i != 0) {
                    this.serverList.remove(info);
                    this.serverList.add(info, false);
                    this.serverList.swapEntries(this.serverList.size() - 1, 0);
                }
                found = true;
                break;
            }
        }

        if (!found) {
            ServerInfo main = new ServerInfo(
                    DragonWorldClient.MAIN_SERVER_NAME,
                    DragonWorldClient.MAIN_SERVER_IP,
                    ServerInfo.ServerType.OTHER
            );
            this.serverList.add(main, false);
            if (this.serverList.size() > 1) {
                this.serverList.swapEntries(this.serverList.size() - 1, 0);
            }
        }

        this.serverList.saveFile();
    }

    @Inject(method = "updateButtonActivationStates", at = @At("TAIL"))
    private void dragonworld$lockButtonsOnMainServer(CallbackInfo ci) {
        if (this.serverList == null || this.serverList.size() == 0) return;
        ServerInfo top = this.serverList.get(0);
        if (DragonWorldClient.MAIN_SERVER_IP.equalsIgnoreCase(top.address)) {
            if (this.buttonEdit != null) this.buttonEdit.active = false;
            if (this.buttonDelete != null) this.buttonDelete.active = false;
        }
    }
}
