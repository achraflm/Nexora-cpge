# Adaptation et suivi d’expériences

Le moteur actif utilise des poids préentraînés. Le script d'expérimentation prépare des recadrages alignés sur un manifeste, évalue un checkpoint local et peut ajuster des adaptateurs LoRA. La distribution d'un adaptateur ou la modification du moteur actif passe par une évaluation et une décision distinctes.

Le premier candidat pour le manuscrit est le checkpoint TrOCR français. Pour les formules, utiliser un checkpoint image-vers-LaTeX de type VisionEncoderDecoder compatible avec `TrOCRProcessor`, avec son tokenizer d'origine. Un export ONNX de production est destiné à l'inférence. Installer les dépendances d'entraînement dans un environnement séparé. Sur la RTX 5060, choisir la roue PyTorch CUDA compatible avec le pilote et une architecture prise en charge. Le script sélectionne CUDA et FP16 quand disponibles. `--cpu` permet une comparaison locale sans GPU. [Installation PyTorch](https://pytorch.org/get-started/locally/)

```powershell
python -m pip install -r backend/document-processor/requirements-training.txt
python backend/document-processor/fine_tune.py config.json annotations.json --images images --prepare-only
python backend/document-processor/fine_tune.py config.json annotations.json --images images --evaluate validation --output runs/pretrained-validation
python backend/document-processor/fine_tune.py config.json annotations.json --images images --output runs/lora-training
python backend/document-processor/fine_tune.py config.json annotations.json --images images --evaluate test --adapter runs/lora-training/adapter --output runs/lora-test
```

Copier `backend/document-processor/training.example.json` et renseigner le chemin local et la révision des poids safetensors. Fixer la graine et conserver le manifeste et ses droits. La configuration d'exemple part d'un lot de taille 1, d'une accumulation de 8, d'un rang LoRA de 8, de 3 époques et d'un taux de 0,0001. Ajuster sur validation, puis lancer une mesure sur test gelé. Figer un second run test du checkpoint d'origine pour la comparaison. Les runs conservent la configuration, les empreintes des poids et du manifeste, l'environnement, le nombre de recadrages, la perte dans l'état du trainer, les métriques et les adaptateurs de fin de run. Activer l'adaptateur côté produit uniquement après test de l'export du modèle et comparaison des copies complètes.

La préparation du corpus de référence a été exécutée. Les pages disponibles forment un lot de test de recherche. Il manque un lot CPGE annoté autorisé pour l'adaptation et la validation. Aucun checkpoint CNC n'a été entraîné dans ces conditions.
