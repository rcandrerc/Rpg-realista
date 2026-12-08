package com.rcandrerc.fundo;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * Porta do robô nos celulares de verdade (Firebase Test Lab, modo "game loop"). Só o Test Lab abre esta tela (pelo
 * pedido TEST_LOOP); o jogador nunca a vê: ela não tem ícone e abre o jogo na hora.
 *
 * Por que uma tela e não mais um apelido do GodotApp (2026-12-04): o Test Lab abre a porta esperando a resposta
 * (startActivityForResult) e só encerra o teste quando ela fecha. O GodotApp do Godot 4.7 abre no modo
 * singleInstancePerTask, que no Android 12 ou mais novo vai sempre para uma tarefa nova; aí o Android devolve "cancelado"
 * na hora ("Activity is launching as a new task, so cancelling activity result") e o Test Lab encerra o teste ~20 s
 * depois de abrir, com o jogo ainda carregando (Galaxy A15 e Moto G54, Android 14, em 23/11 e 04/12). No Android 10
 * (Galaxy S9) esse modo não existe e o jogo ficava aberto. Agora esta tela simples (modo normal) recebe o pedido, abre
 * o jogo e fica parada atrás dele, segurando o teste aberto até o jogo fechar (o robô fecha no fim: robo.cfg sair=true).
 */
public class TesteLoop extends Activity {
	@Override
	protected void onCreate(Bundle salvo) {
		super.onCreate(salvo);
		if (salvo != null) {
			// O Android só recria esta tela depois que o processo do jogo morreu (o robô terminou e fechou o jogo, ou o
			// celular o matou): fecha, e o Test Lab recebe a resposta e encerra o teste.
			finish();
			return;
		}
		Intent jogo = new Intent();
		jogo.setClassName(getPackageName(), "com.godot.game.GodotApp");
		jogo.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
		// Gráficos (André 2026-12-08, "passar para gráficos"): só no robô do Test Lab, o motor escreve no log do Android, a
		// cada segundo, quanto cada etapa do desenho levou na placa de vídeo ("GPU PROFILE": sombras, opacos, céu...).
		// O GodotActivity lê os parâmetros da linha de comando deste extra; o jogador nunca passa por aqui.
		// O nome é --gpu-profile (godot --help): o primeiro AAR mandava --profile-gpu, o motor ignorava e o log do Firebase
		// de 08/12 saiu sem nenhum "GPU PROFILE".
		jogo.putExtra("command_line_params", new String[] {"--gpu-profile"});
		startActivity(jogo);
	}
}
