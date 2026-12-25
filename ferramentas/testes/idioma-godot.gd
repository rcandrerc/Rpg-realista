extends SceneTree
# Frases montadas em inglês (godot-prototipo/idioma.gd), sem o jogo inteiro.
# Rodar: godot --headless --path godot-prototipo --script ../ferramentas/testes/idioma-godot.gd

const Idioma = preload("res://idioma.gd")

func _init() -> void:
	Idioma.iniciar()
	Idioma.trocar("en")
	var casos := {
		"Mochila": "Inventory",
		# falas prontas da Cecília/Dario no chat (André 2026-11-15: jogando em inglês, vinham em português)
		"Ei! Que bom que mandou mensagem, tava entediada.": "Hey! Glad you messaged, I was bored.",
		"Bora pescar! Fica perto que eu acho um lugar.": "Let's go fishing! Stay close and I'll find a spot.",
		"Agora tô com Bia! Assim que eu terminar aqui, a gente vê isso, tá?": "I'm with Bia right now! As soon as I'm done here, we'll do that, okay?",
		"Nível 7": "Level 7",
		"Dano 95% do Dano físico · ≈ 10 · Alcance 3.2 m · Quebrado +6% · 4 s · Sem mana · Recarga 0.5 s":
			"Damage 95% of Physical damage · ≈ 10 · Range 3.2 m · Broken +6% · 4 s · No mana · Cooldown 0.5 s",
		"Dano 110% do Dano físico ×2": "Damage 110% of Physical damage ×2",
		"Libera no nível 4. Mana máx. +10% · regeneração de mana +0,3/s": "Unlocks at level 4. Max mana +10% · mana regen +0.3/s",
		"Nível 12! +5 pontos de atributo": "Level 12! +5 attribute points",
		"Apagar Ruiva?": "Delete Ruiva?",
		"Tem 2 peças na mochila para este lugar": "2 pieces in your inventory for this slot",
		"Missão cumprida: Ruiva": "Quest complete: Ruiva",
		"Durabilidade 40/50 · conserto 12 ouro": "Durability 40/50 · repair 12 gold",
		"Você está perto da Fornalha e da Bigorna: aqui fica tudo o que elas fazem. Os outros submenus mostram o resto.":
			"You're near the Furnace and the Anvil: here's everything they make. The other tabs show the rest.",
		"Destruir 3 peças Raras da mochila?\nPeças com cadeado e as do corpo ficam.":
			"Destroy 3 Rare pieces from your inventory?\nLocked and equipped pieces are kept.",
		"Derrube Puglins na Clareira dos Puglins 3/6": "Take down Puglins in Puglin Glade 3/6",
		"Vendeu 3 Lenha por 12 de ouro": "Sold 3 Firewood for 12 gold",
		"Pack entregue! +40 de ouro (veio de navio!)": "Pack delivered! +40 gold (came by ship!)",
		"Tô precisando de Cenoura. Se você me arrumar, fico te devendo uma.": "I need Carrot. If you can get me some, I owe you one.",
		"Sem combustível! Toque no carrinho e abasteça.": "Out of fuel! Tap the cart to refuel.",
		"Para 16 lugares:\n5 Lenha, 2 Barra de ferro": "For 16 slots:\n5 Firewood, 2 Iron Bar",
		"Rosa compra o que você tiver: na Mochila, toque no item e em Vender. A banca dela também é a do Alfaiate (Profissões → Alfaiate).":
			"Rosa buys whatever you have: in your Inventory, tap the item and then Sell. Her stall is also the Tailor's (Professions → Tailor).",
		"Uma frase nova de teste e sem tradução": "Uma frase nova de teste e sem tradução", # modelo curto ("%s e %s", "%d de %s") não pica a frase
		"Ruiva": "Ruiva",
		# títulos com o enfeite do brilho (André 2026-12-24: em inglês ficavam em português)
		"◆ Rei da Matilha ◆": "◆ King of the Pack ◆",
		"◇ Gladiador ◇": "◇ Gladiator ◇",
		"◆◇ Mata-Dragões ◇◆": "◆◇ Dragonslayer ◇◆",
		"Venceu o Uivo-Rei · +5% crítico": "Defeated the Howl King · +5% critical",
		"12": "12",
		# menu do Clã em English (André 2026-12-01: vinha tudo em português)
		"Agora: Parado": "Now: Idle",
		"Livre": "Free",
		"Me seguir": "Follow me",
		"Minério de ferro": "Iron Ore",
		"Fragmento rúnico": "Rune Shard",
		"Coletando minério de ferro": "Gathering Iron Ore",
		"Levando lenha ao Baú do Clã": "Taking Firewood to the Clan Chest",
		"Protegendo o carrinho": "Guarding the cart",
		"Veterano Nv 73 · 561/semana": "Veteran Lv 73 · 561/week",
		"Plantou 3 (4/10)": "Planted 3 (4/10)",
		"Tô cansado, rendendo pouco (moral 20). Vem jogar comigo que eu animo.": "I'm tired and not getting much done (morale 20). Come play with me and I'll cheer up.",
		# varredura do lançamento (André 2026-12-25): aviso de reinício, clã, jantar, reputação, guerra, morte
		"SERVIDOR REINICIANDO EM": "SERVER RESTARTING IN",
		"Seu progresso fica salvo. O jogo volta sozinho.": "Your progress is saved. The game will reconnect on its own.",
		"O servidor vai reiniciar em 1 minuto": "The server will restart in 1 minute",
		"O servidor vai reiniciar em 40 segundos": "The server will restart in 40 seconds",
		"Ivo, amanhã cedo a gente revisa as armas antes de sair.": "Ivo, first thing tomorrow we check our weapons before heading out.",
		"Passei na Clareira hoje. Tudo limpo, nenhum lobo por perto.": "I patrolled in the Glade today. All clear, no wolf in sight.",
		"Vou contar uma do pessoal da Geada: eles se perdem até na própria base!": "Here's one about the folks from Frost: they get lost in their own base!",
		"Ensopado de carne na medida. Bom pra aguentar a ronda.": "Meat Stew, just right. Good fuel for the patrol.",
		"Jantar do clã: 3 recrutas comeuram. Moral +5 para cada um": "Clan dinner: 3 recruits ate. Morale +5 for each of them",
		"Você se levanta de novo. Perdeu 12 de ouro. O equipamento desgastou": "You get back up. Lost 12 gold. Your gear wore down",
		"Contratou Ivo (Veterano Nv 40)": "Hired Ivo (Veteran Lv 40)",
		"Clã Nv 2: 1 vaga. Melhore o clã para abrir outra": "Clan Lv 2: 1 slot. Upgrade the clan to open another",
		"Phoenix Wings: agora você é Aliado": "Phoenix Wings: you are now Ally",
		"⚔ Emboscada! Rufo (Geada) vão atrás do seu pack!": "⚔ Ambush! Rufo (Frost) are after your pack!",
		"Vem, Rufo.": "Come on, Rufo.",
		"Ruiva, 3 a 5. Quer mais?": "Ruiva, 3 to 5. Want more?",
		"Pegou: Peixe · 1,2 kg": "Caught: Fish · 1,2 kg",
	}
	var bons := 0
	var falhas := 0
	for pt in casos:
		var en := Idioma.frase(pt)
		if en == casos[pt]:
			bons += 1
		else:
			falhas += 1
			print("FALHOU: ", pt.replace("\n", " | "), " => ", en.replace("\n", " | "))
	Idioma.trocar("pt")
	if Idioma.frase("Mochila") == "Mochila" and TranslationServer.translate("Mochila") == "Mochila":
		bons += 1
	else:
		falhas += 1
		print("FALHOU: voltar para Português")
	# casa decimal: "2,83%" em português, "2.83%" em inglês (André 2026-12-25, a barra de XP)
	Idioma.trocar("en")
	var dec_en := Idioma.decimal("2.83%")
	Idioma.trocar("pt")
	if dec_en == "2.83%" and Idioma.decimal("2.83%") == "2,83%":
		bons += 1
	else:
		falhas += 1
		print("FALHOU: casa decimal")
	print("idioma: %d ok, %d falhas" % [bons, falhas])
	quit()
